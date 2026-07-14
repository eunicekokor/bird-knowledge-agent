# Agent Instructions — Bird Knowledge Agent

This file provides guidance for AI coding agents working in this repository.

---

## Updating Prompts

Prompts live in `src/agent/prompts/` — one file per pipeline stage:

```
src/agent/prompts/
  classify.ts   ← Stage 1: understand the ask → QueryPlan
  research.ts   ← Stage 2: gather facts via tool loop → BirdFacts
  compose.ts    ← Stage 4: write the final answer → BirdAnswer
  registry.ts   ← assembles PROMPT_REGISTRY + getPrompt / activeVersion
  index.ts      ← re-exports constants used by the pipeline
```

### Rules

1. **Never edit an existing version.** Previous versions are the audit history. Always add a new version entry.
2. **One file per prompt.** Changes to the classify prompt go in `classify.ts` only.
3. **Flip `active` to activate.** The pipeline picks up the change automatically — no other files need editing.
4. **Write a `notes` field.** Explain what changed and why (one sentence is enough).

### How to add a new version

Edit the relevant prompt file (e.g. `src/agent/prompts/classify.ts`):

```ts
export const ENTRY: PromptEntry = {
  description: "...",
  active: "v2",          // ← flip to the new version
  versions: {
    v1: { ... },         // ← leave v1 untouched
    v2: {
      created: "YYYY-MM-DD",
      notes: "One sentence describing what changed and why.",
      content: `...`,
    },
  },
};
```

That's it. The constants `CLASSIFY_SYSTEM`, `RESEARCH_SYSTEM`, and `COMPOSE_SYSTEM`
are derived from the active versions at import time, so the pipeline uses the new
prompt immediately without any further changes.

### How to inspect the registry at runtime

```ts
import { PROMPT_REGISTRY, activeVersion, getPrompt } from "./agent/prompts/index.js";

activeVersion("classify");          // -> "v1"
getPrompt("classify");              // -> active version content
getPrompt("classify", "v1");        // -> specific version content
Object.keys(PROMPT_REGISTRY.classify.versions);  // -> ["v1", ...]
```

---

## Architecture notes

- Fixed 4-stage pipeline: `stage_classify` → `stage_research` → `stage_verify` → `stage_compose`.
- Stages 1, 2, 4 call Claude; stage 3 (`stage_verify`) is deterministic.
- **No tracing SDKs or auto-instrumentation** — this app is deliberately
  un-instrumented so it can serve as a clean target for later instrumentation experiments.
