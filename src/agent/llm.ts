/**
 * Anthropic client + hardcoded MODEL constant.
 * Intentionally no caching — repeated identical calls across turns
 * (a classic LLM-app pitfall for later observability testing).
 */

import Anthropic from "@anthropic-ai/sdk";
import type { MessageParam } from "@anthropic-ai/sdk/resources/messages";

/** Hardcoded model — easy to change; deliberately not env-driven. */
export const MODEL = "claude-sonnet-4-6";
export const MAX_TOKENS = 2048;

let _client: Anthropic | null = null;

export function getClient(): Anthropic {
  if (!_client) {
    _client = new Anthropic();
  }
  return _client;
}

export type { MessageParam };
