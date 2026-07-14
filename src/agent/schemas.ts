/**
 * Zod schemas that form the typed contract between pipeline stages.
 * Every stage returns one of these models; structured outputs give
 * later instrumentation a clean typed shape to serialize.
 */

import { z } from "zod";

// ---------------------------------------------------------------------------
// Enums / shared
// ---------------------------------------------------------------------------

export const IntentSchema = z.enum([
  "identification",
  "habitat",
  "diet",
  "migration",
  "conservation",
  "comparison",
  "general",
]);
export type Intent = z.infer<typeof IntentSchema>;

export const ChatTurnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string(),
});
export type ChatTurn = z.infer<typeof ChatTurnSchema>;

// ---------------------------------------------------------------------------
// Stage 1 output: QueryPlan
// ---------------------------------------------------------------------------

export const QueryPlanSchema = z.object({
  species: z
    .array(z.string())
    .describe("Target bird species (common and/or scientific names)."),
  intent: IntentSchema.describe("Primary intent of the user question."),
  comparison_targets: z
    .array(z.string())
    .default([])
    .describe("Additional species when intent is comparison."),
  notes: z
    .string()
    .default("")
    .describe("Brief free-text notes about the ask (optional)."),
});
export type QueryPlan = z.infer<typeof QueryPlanSchema>;

// ---------------------------------------------------------------------------
// Stage 2 output: BirdFacts
// ---------------------------------------------------------------------------

export const FactItemSchema = z.object({
  topic: z.string().describe("e.g. diet, habitat, range, taxonomy"),
  claim: z.string().describe("A specific factual claim."),
  source: z.string().describe("Where this claim came from (tool name or URL)."),
});
export type FactItem = z.infer<typeof FactItemSchema>;

export const BirdFactsSchema = z.object({
  species: z.array(z.string()).default([]),
  facts: z.array(FactItemSchema).default([]),
  sources: z
    .array(z.string())
    .default([])
    .describe("Distinct source labels / URLs used while researching."),
  research_notes: z
    .string()
    .default("")
    .describe("Free-text notes from the research stage."),
});
export type BirdFacts = z.infer<typeof BirdFactsSchema>;

// ---------------------------------------------------------------------------
// Stage 3 output: VerifiedFacts (deterministic)
// ---------------------------------------------------------------------------

export const DisagreementSchema = z.object({
  claim: z.string(),
  kb_value: z.string(),
  research_value: z.string(),
  field: z.string(),
});
export type Disagreement = z.infer<typeof DisagreementSchema>;

export const VerifiedFactsSchema = z.object({
  species: z.array(z.string()).default([]),
  facts: z.array(FactItemSchema).default([]),
  sources: z.array(z.string()).default([]),
  kb_matches: z.array(z.string()).default([]),
  disagreements: z.array(DisagreementSchema).default([]),
  confidence: z
    .number()
    .min(0)
    .max(1)
    .describe("Heuristic confidence score (magic-number inspired)."),
  research_notes: z.string().default(""),
});
export type VerifiedFacts = z.infer<typeof VerifiedFactsSchema>;

// ---------------------------------------------------------------------------
// Stage 4 output: BirdAnswer
// ---------------------------------------------------------------------------

export const BirdAnswerSchema = z.object({
  answer: z.string().describe("Friendly, cited answer for the user."),
  sources: z.array(z.string()).default([]),
  species: z.array(z.string()).default([]),
  confidence: z.number().min(0).max(1).optional(),
});
export type BirdAnswer = z.infer<typeof BirdAnswerSchema>;

// ---------------------------------------------------------------------------
// Steps (exposed to UI for the pre-tracing "Steps" panel)
// ---------------------------------------------------------------------------

export const ToolCallSummarySchema = z.object({
  name: z.string(),
  input: z.record(z.unknown()).default({}),
  preview: z.string().default(""),
});
export type ToolCallSummary = z.infer<typeof ToolCallSummarySchema>;

export const StageStepSchema = z.object({
  stage: z.string(),
  summary: z.string(),
  tool_calls: z.array(ToolCallSummarySchema).default([]),
});
export type StageStep = z.infer<typeof StageStepSchema>;

// ---------------------------------------------------------------------------
// Request / Response envelope
// ---------------------------------------------------------------------------

export const ChatRequestSchema = z.object({
  message: z.string().min(1),
  history: z.array(ChatTurnSchema).default([]),
});
export type ChatRequest = z.infer<typeof ChatRequestSchema>;

export const ChatResponseSchema = BirdAnswerSchema.extend({
  steps: z.array(StageStepSchema).default([]),
});
export type ChatResponse = z.infer<typeof ChatResponseSchema>;
