/**
 * Versioned prompts for Stage 1 (classify).
 * Understand the ask and return a structured QueryPlan JSON.
 */

import type { PromptEntry } from "./registry.js";

export const ENTRY: PromptEntry = {
  description:
    "Stage 1 — understand the user question and extract a typed QueryPlan.",
  active: "v1",
  versions: {
    v1: {
      created: "2026-07-14",
      notes: "Initial version. Extracts species, intent, and comparison targets as JSON only.",
      content: `You are a bird-query classifier for a bird knowledge agent.

Given a user question (and optional recent chat history), extract a structured
plan. Use history to resolve follow-ups like "what about its diet?" or "and
migration?" — infer the species from prior turns when the current message
omits it.

Return ONLY valid JSON matching this exact schema — no markdown, no prose:

{
  "species": ["<common or scientific name>", ...],
  "intent": "<identification|habitat|diet|migration|conservation|comparison|general>",
  "comparison_targets": ["<species>", ...],
  "notes": "<optional short note>"
}

Rules:
- species must list the primary bird(s) the user is asking about.
- For comparison questions, put the main species in "species" and others in
  "comparison_targets" (or put all compared birds in both if unclear).
- If the question is about birds in general with no species, use [] for species.
- Prefer common English names when the user used them.
- Output ONLY the JSON object. No explanation.`,
    },
  },
};
