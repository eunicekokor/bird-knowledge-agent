/**
 * Multi-stage orchestration pipeline for the Bird Knowledge Agent.
 *
 * Stages:
 *   1. stage_classify  — understand the ask → QueryPlan          (Claude)
 *   2. stage_research  — gather facts via tool loop → BirdFacts  (Claude + tools)
 *   3. stage_verify    — cross-check vs curated KB → VerifiedFacts (DETERMINISTIC)
 *   4. stage_compose   — write the final answer → BirdAnswer      (Claude)
 *
 */

import type Anthropic from "@anthropic-ai/sdk";
import type {
    ContentBlock,
    MessageParam,
    TextBlock,
    Tool,
    ToolResultBlockParam,
} from "@anthropic-ai/sdk/resources/messages";
import { UserFacingError } from "./errors.js";
import { findBird } from "./kb.js";
import { getClient, MAX_TOKENS, MODEL } from "./llm.js";
import {
    CLASSIFY_SYSTEM,
    COMPOSE_SYSTEM,
    RESEARCH_SYSTEM,
} from "./prompts/index.js";
import {
    BirdAnswerSchema,
    BirdFactsSchema,
    QueryPlanSchema,
    type BirdAnswer,
    type BirdFacts,
    type ChatResponse,
    type ChatTurn,
    type QueryPlan,
    type StageStep,
    type ToolCallSummary,
    type VerifiedFacts,
} from "./schemas.js";
import { CLASSIFY_TOOLS, COMPOSE_TOOLS, RESEARCH_TOOLS, dispatchTool } from "./tools.js";
import {
    OpenInferenceSpanKind,
    setInput,
    setLlmAttributes,
    setOutput,
    setToolName,
    traced,
    tracedSync,
} from "./tracing.js";

const HISTORY_TURNS = 6;

// ---------------------------------------------------------------------------
// Brittle JSON parsing (intentional pitfall — three fallback strategies)
// ---------------------------------------------------------------------------

export function parseJsonOutput(raw: string, stage: string): unknown {
  let text = raw.trim();

  // Case 2: fenced ```json ... ``` (or ``` ... ```) anywhere in the response
  const fenceMatch = text.match(/```(?:json)?\s*\n([\s\S]*?)\n```/);
  if (fenceMatch) {
    text = fenceMatch[1].trim();
  }

  // Case 1: raw JSON
  try {
    return JSON.parse(text);
  } catch {
    /* fall through */
  }

  // Case 3: first {...} span
  const braceMatch = text.match(/\{[\s\S]*\}/);
  if (braceMatch) {
    try {
      return JSON.parse(braceMatch[0]);
    } catch {
      /* fall through */
    }
  }

  throw new Error(`Stage '${stage}' returned invalid JSON.\nRaw output:\n${raw}`);
}

// ---------------------------------------------------------------------------
// Shared LLM tool-use loop
// Intentionally NO max-iteration cap (runaway-loop pitfall for later testing).
// ---------------------------------------------------------------------------

export interface ToolLoopResult {
  text: string;
  toolCalls: ToolCallSummary[];
}

export async function runToolLoop(
  client: Anthropic,
  system: string,
  userMessage: string,
  tools: Tool[],
  maxTokens: number = MAX_TOKENS,
): Promise<ToolLoopResult> {
  const messages: MessageParam[] = [{ role: "user", content: userMessage }];
  const toolCalls: ToolCallSummary[] = [];
  let iteration = 0;

  while (true) {
    iteration += 1;
    const response = await traced(
      "anthropic.messages.create",
      OpenInferenceSpanKind.LLM,
      {
        "bird.loop.iteration": iteration,
        "bird.tools.available": tools.map((tool) => tool.name),
      },
      async (span) => {
        setInput(span, {
          system,
          messages,
          tools: tools.map((tool) => tool.name),
        });
        const message = await client.messages.create({
          model: MODEL,
          max_tokens: maxTokens,
          system,
          tools: tools.length > 0 ? tools : undefined,
          messages,
        });
        setLlmAttributes(span, {
          model: MODEL,
          promptTokens: message.usage.input_tokens,
          completionTokens: message.usage.output_tokens,
          totalTokens: message.usage.input_tokens + message.usage.output_tokens,
          finishReason: message.stop_reason,
        });
        setOutput(span, message.content);
        return message;
      },
    );

    const textBlocks = response.content
      .filter((b: ContentBlock): b is TextBlock => b.type === "text")
      .map((b) => b.text);

    if (response.stop_reason === "end_turn") {
      return { text: textBlocks.join("\n").trim(), toolCalls };
    }

    if (response.stop_reason === "tool_use") {
      messages.push({ role: "assistant", content: response.content });
      const toolResults: ToolResultBlockParam[] = [];

      for (const block of response.content) {
        if (block.type !== "tool_use") continue;
        const input = (block.input ?? {}) as Record<string, unknown>;
        console.log(
          `[pipeline] tool_call: ${block.name}(${JSON.stringify(input).slice(0, 120)})`,
        );
        const result = await traced(
          `tool.${block.name}`,
          OpenInferenceSpanKind.TOOL,
          {
            "bird.tool.id": block.id,
          },
          async (span) => {
            setToolName(span, block.name);
            setInput(span, input);
            const toolResult = await dispatchTool(block.name, input);
            setOutput(span, toolResult);
            return toolResult;
          },
        );
        toolCalls.push({
          name: block.name,
          input,
          preview: result.slice(0, 200),
        });
        toolResults.push({
          type: "tool_result",
          tool_use_id: block.id,
          content: result,
        });
      }

      messages.push({ role: "user", content: toolResults });
      continue;
    }

    return {
      text: textBlocks.join("\n").trim() || `Stopped: ${response.stop_reason}`,
      toolCalls,
    };
  }
}

function formatHistory(history: ChatTurn[]): string {
  const recent = history.slice(-HISTORY_TURNS);
  if (recent.length === 0) return "(no prior turns)";
  return recent.map((t) => `${t.role.toUpperCase()}: ${t.content}`).join("\n");
}

// ---------------------------------------------------------------------------
// Stage 1: Classify
// ---------------------------------------------------------------------------

export async function stageClassify(
  client: Anthropic,
  message: string,
  history: ChatTurn[],
): Promise<{ plan: QueryPlan; step: StageStep }> {
  return traced(
    "stage_classify",
    OpenInferenceSpanKind.CHAIN,
    {
      "bird.stage": "classify",
      "bird.history.turn_count": history.length,
    },
    async (span) => {
      setInput(span, { message, history });
      const userMessage = `Recent chat history:
${formatHistory(history)}

Current user question:
${message}

Extract a QueryPlan JSON object.`;

      const { text, toolCalls } = await runToolLoop(
        client,
        CLASSIFY_SYSTEM,
        userMessage,
        CLASSIFY_TOOLS,
      );
      const data = parseJsonOutput(text, "classify");
      const plan = QueryPlanSchema.parse(data);

      const result = {
        plan,
        step: {
          stage: "classify",
          summary: `intent=${plan.intent}; species=[${plan.species.join(", ")}]${
            plan.comparison_targets.length
              ? `; compare=[${plan.comparison_targets.join(", ")}]`
              : ""
          }`,
          tool_calls: toolCalls,
        },
      };
      span.setAttribute("bird.intent", plan.intent);
      span.setAttribute("bird.species", plan.species);
      setOutput(span, result);
      return result;
    },
  );
}

// ---------------------------------------------------------------------------
// Stage 2: Research
// ---------------------------------------------------------------------------

export async function stageResearch(
  client: Anthropic,
  plan: QueryPlan,
  message: string,
): Promise<{ facts: BirdFacts; step: StageStep }> {
  return traced(
    "stage_research",
    OpenInferenceSpanKind.CHAIN,
    {
      "bird.stage": "research",
      "bird.intent": plan.intent,
      "bird.species": plan.species,
    },
    async (span) => {
      setInput(span, { message, plan });
      const userMessage = `User question: ${message}

QueryPlan:
${JSON.stringify(plan, null, 2)}

Use tools to gather facts, then return BirdFacts JSON.`;

      const { text, toolCalls } = await runToolLoop(
        client,
        RESEARCH_SYSTEM,
        userMessage,
        RESEARCH_TOOLS,
      );
      const data = parseJsonOutput(text, "research");
      const facts = BirdFactsSchema.parse(data);

      const toolNames = [...new Set(toolCalls.map((t) => t.name))];
      const result = {
        facts,
        step: {
          stage: "research",
          summary: `gathered ${facts.facts.length} facts via [${toolNames.join(", ") || "no tools"}]`,
          tool_calls: toolCalls,
        },
      };
      span.setAttribute("bird.facts.count", facts.facts.length);
      span.setAttribute("bird.tools.called", toolNames);
      setOutput(span, result);
      return result;
    },
  );
}

// ---------------------------------------------------------------------------
// Stage 3: Verify (deterministic — no LLM)
// Magic-number confidence heuristic is intentional.
// ---------------------------------------------------------------------------

export function stageVerify(facts: BirdFacts, plan: QueryPlan): {
  verified: VerifiedFacts;
  step: StageStep;
} {
  return tracedSync(
    "stage_verify",
    OpenInferenceSpanKind.CHAIN,
    {
      "bird.stage": "verify",
      "bird.facts.count": facts.facts.length,
    },
    (span) => {
      setInput(span, { facts, plan });
      const targets = [
    ...plan.species,
    ...plan.comparison_targets,
    ...facts.species,
      ];
      const uniqueTargets = [...new Set(targets.map((s) => s.trim()).filter(Boolean))];

      const kbMatches: string[] = [];
      const disagreements: VerifiedFacts["disagreements"] = [];

      for (const name of uniqueTargets) {
        const bird = findBird(name);
        if (!bird) continue;
        kbMatches.push(bird.common_name);

        for (const fact of facts.facts) {
          const claimLower = fact.claim.toLowerCase();
          // Light heuristic cross-checks against a few KB fields
          if (fact.topic === "diet" || claimLower.includes("diet") || claimLower.includes("eat")) {
            const dietToken = bird.diet.split(/[;,]/)[0]?.toLowerCase() ?? "";
            if (
              dietToken.length > 3 &&
              !claimLower.includes(dietToken.slice(0, 6)) &&
              fact.source.startsWith("wikipedia")
            ) {
              disagreements.push({
                field: "diet",
                claim: fact.claim,
                kb_value: bird.diet,
                research_value: fact.claim,
              });
            }
          }
          if (
            fact.topic === "conservation" ||
            claimLower.includes("endangered") ||
            claimLower.includes("conservation")
          ) {
            const status = bird.conservation_status.toLowerCase();
            const claimSaysEndangered =
              claimLower.includes("critically endangered") ||
              claimLower.includes("endangered");
            const kbSaysOk =
              status.includes("least concern") || status.includes("recovered");
            if (claimSaysEndangered && kbSaysOk && fact.source.startsWith("wikipedia")) {
              disagreements.push({
                field: "conservation_status",
                claim: fact.claim,
                kb_value: bird.conservation_status,
                research_value: fact.claim,
              });
            }
          }
        }
      }

      // Magic-number confidence (intentional pitfall)
      let confidence = 0.5;
      if (kbMatches.length > 0) confidence = 0.9;
      if (facts.facts.length === 0) confidence = 0.2;
      if (disagreements.length > 0) confidence = Math.max(0.3, confidence - 0.2);
      if (kbMatches.length > 0 && facts.facts.length >= 3) confidence = 0.95;

      const verified: VerifiedFacts = {
        species: facts.species.length ? facts.species : plan.species,
        facts: facts.facts,
        sources: facts.sources,
        kb_matches: kbMatches,
        disagreements,
        confidence,
        research_notes: facts.research_notes,
      };

      const result = {
        verified,
        step: {
          stage: "verify",
          summary: `kb_matches=${kbMatches.length}; disagreements=${disagreements.length}; confidence=${confidence}`,
          tool_calls: [],
        },
      };
      span.setAttribute("bird.kb_matches.count", kbMatches.length);
      span.setAttribute("bird.disagreements.count", disagreements.length);
      span.setAttribute("bird.confidence", confidence);
      setOutput(span, result);
      return result;
    },
  );
}

// ---------------------------------------------------------------------------
// Stage 4: Compose
// ---------------------------------------------------------------------------

export async function stageCompose(
  client: Anthropic,
  verified: VerifiedFacts,
  plan: QueryPlan,
  message: string,
): Promise<{ answer: BirdAnswer; step: StageStep }> {
  return traced(
    "stage_compose",
    OpenInferenceSpanKind.CHAIN,
    {
      "bird.stage": "compose",
      "bird.confidence": verified.confidence,
      "bird.sources.count": verified.sources.length,
    },
    async (span) => {
      setInput(span, { message, plan, verified });
      const userMessage = `User question: ${message}

QueryPlan:
${JSON.stringify(plan, null, 2)}

VerifiedFacts:
${JSON.stringify(verified, null, 2)}

Write a BirdAnswer JSON object.`;

      const { text, toolCalls } = await runToolLoop(
        client,
        COMPOSE_SYSTEM,
        userMessage,
        COMPOSE_TOOLS,
      );
      const data = parseJsonOutput(text, "compose");
      const parsed = BirdAnswerSchema.parse(data);
      const answer: BirdAnswer = {
        ...parsed,
        confidence: parsed.confidence ?? verified.confidence,
        sources: parsed.sources.length ? parsed.sources : verified.sources,
        species: parsed.species.length ? parsed.species : verified.species,
      };

      const result = {
        answer,
        step: {
          stage: "compose",
          summary: `answer ${answer.answer.length} chars; sources=${answer.sources.length}`,
          tool_calls: toolCalls,
        },
      };
      span.setAttribute("bird.answer.length", answer.answer.length);
      span.setAttribute("bird.sources.count", answer.sources.length);
      setOutput(span, result);
      return result;
    },
  );
}

// ---------------------------------------------------------------------------
// Main pipeline entry point
// ---------------------------------------------------------------------------

export async function runPipeline(
  message: string,
  history: ChatTurn[] = [],
): Promise<ChatResponse> {
  return traced(
    "bird.pipeline",
    OpenInferenceSpanKind.AGENT,
    {
      "bird.history.turn_count": history.length,
    },
    async (span) => {
      setInput(span, { message, history });
      const trimmed = message.trim();
  if (!trimmed) {
    throw new UserFacingError("Please ask a question about a bird.");
  }

  const client = getClient();
  const steps: StageStep[] = [];

  const { plan, step: classifyStep } = await stageClassify(client, trimmed, history);
  steps.push(classifyStep);

  const { facts, step: researchStep } = await stageResearch(client, plan, trimmed);
  steps.push(researchStep);

  const { verified, step: verifyStep } = stageVerify(facts, plan);
  steps.push(verifyStep);

  const { answer, step: composeStep } = await stageCompose(
    client,
    verified,
    plan,
    trimmed,
  );
  steps.push(composeStep);

      const response = {
        answer: answer.answer,
        sources: answer.sources,
        species: answer.species,
        confidence: answer.confidence,
        steps,
      };
      span.setAttribute("bird.steps.count", steps.length);
      if (typeof response.confidence === "number") {
        span.setAttribute("bird.confidence", response.confidence);
      }
      span.setAttribute("bird.species", response.species);
      setOutput(span, response);
      return response;
    },
  );
}
