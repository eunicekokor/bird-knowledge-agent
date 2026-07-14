/**
 * Assembles the PROMPT_REGISTRY from individual prompt modules and exposes
 * getPrompt() / activeVersion() accessors.
 */

import { ENTRY as classify } from "./classify.js";
import { ENTRY as research } from "./research.js";
import { ENTRY as compose } from "./compose.js";

export interface PromptVersion {
  created: string;
  notes: string;
  content: string;
}

export interface PromptEntry {
  description: string;
  active: string;
  versions: Record<string, PromptVersion>;
}

export const PROMPT_REGISTRY: Record<string, PromptEntry> = {
  classify,
  research,
  compose,
};

export function getPrompt(name: string, version?: string): string {
  const entry = PROMPT_REGISTRY[name];
  if (!entry) {
    throw new Error(`Unknown prompt: ${name}`);
  }
  const v = version ?? entry.active;
  const ver = entry.versions[v];
  if (!ver) {
    throw new Error(`Unknown version ${v} for prompt ${name}`);
  }
  return ver.content;
}

export function activeVersion(name: string): string {
  const entry = PROMPT_REGISTRY[name];
  if (!entry) {
    throw new Error(`Unknown prompt: ${name}`);
  }
  return entry.active;
}
