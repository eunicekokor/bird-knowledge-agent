/**
 * Versioned prompt registry for the Bird Knowledge Agent.
 *
 * Public API:
 *   PROMPT_REGISTRY          dict of all prompts and their version history
 *   getPrompt(name, ver)     fetch a prompt's content (defaults to active)
 *   activeVersion(name)      return the active version label, e.g. "v1"
 *
 * Module-level constants (used directly by the pipeline):
 *   CLASSIFY_SYSTEM
 *   RESEARCH_SYSTEM
 *   COMPOSE_SYSTEM
 */

import { PROMPT_REGISTRY, activeVersion, getPrompt } from "./registry.js";

export { PROMPT_REGISTRY, activeVersion, getPrompt };

export const CLASSIFY_SYSTEM = getPrompt("classify");
export const RESEARCH_SYSTEM = getPrompt("research");
export const COMPOSE_SYSTEM = getPrompt("compose");
