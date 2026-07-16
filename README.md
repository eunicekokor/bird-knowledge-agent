# Bird Knowledge Agent

A multi-stage TypeScript / Node bird Q&A agent with a chat UI. Answers questions
about birds around the world using a curated in-repo knowledge base plus keyless
Wikipedia APIs.

**Purpose:** a realistic, multi-step LLM application — multiple Claude calls,
real tool calls, and authentic LLM-application pitfalls — instrumented with
Arize AX / OpenInference tracing for observability experiments.

Sibling of [`grocery-nutrition-agent`](../grocery-nutrition-agent) (Python /
FastAPI), but here: **TypeScript**, chat-first, hybrid bird data, fixed
pipeline, and Arize AX tracing.

---

## Pipeline

```
User question (+ recent chat history)
  → stage_classify   → QueryPlan     (Claude)
  → stage_research   → BirdFacts     (Claude + tools)
  → stage_verify     → VerifiedFacts (DETERMINISTIC)
  → stage_compose    → BirdAnswer    (Claude)
```

| Stage | Role |
|---|---|
| `stage_classify` | Species, intent, comparison targets |
| `stage_research` | Bounded tool loop over KB + Wikipedia |
| `stage_verify` | Cross-check vs curated KB; heuristic confidence |
| `stage_compose` | Friendly, cited answer |

---

## Project structure

```
bird-knowledge-agent/
  package.json
  tsconfig.json
  .env.example
  AGENTS.md                 # prompt-versioning rules
  src/
    server.ts               # Express: GET /, POST /chat, GET /health
    agent/
      pipeline.ts           # orchestrator + 4 stages + tool loop
      tools.ts              # tool impls + Anthropic schemas + dispatchTool
      schemas.ts            # Zod contract
      kb.ts                 # curated bird knowledge base
      llm.ts                # Anthropic client + MODEL constant
      errors.ts             # UserFacingError
      prompts/              # versioned prompts (classify / research / compose)
  public/
    index.html              # single-file chat UI + Steps panel
```

---

## Setup

### 1. Install

```bash
npm install
```

### 2. Configure env

```bash
cp .env.example .env
# set ANTHROPIC_API_KEY=
```

| Variable | Required | Description |
|---|---|---|
| `ANTHROPIC_API_KEY` | Yes | Anthropic API key |
| `PORT` | No | Server port (default `3000`) |
| `ARIZE_API_KEY` | No | Arize AX API key; enables trace export when paired with `ARIZE_SPACE_ID` |
| `ARIZE_SPACE_ID` | No | Arize AX Space ID |
| `ARIZE_PROJECT_NAME` | No | Arize tracing project name (default `bird-knowledge-agent`) |
| `ARIZE_COLLECTOR_ENDPOINT` | No | OTLP HTTPS trace endpoint (default `https://otlp.arize.com/v1/traces` when Arize credentials are set) |
| `ARIZE_TRACING_CONSOLE` | No | Set to `true` to print spans locally for debugging |
| `ARIZE_HIDE_INPUTS` / `ARIZE_HIDE_OUTPUTS` | No | Set to `true` to redact captured inputs or outputs |

No Wikipedia API key is required.

### 3. Run

```bash
npm run dev
# → http://localhost:3000
```

Production-style (no watch):

```bash
npm start
```

### 4. Enable Arize AX tracing

Create a tracing project in Arize AX, then set the Space ID and API key in the
same shell that starts the app:

```bash
export ARIZE_SPACE_ID="your-space-id"
export ARIZE_API_KEY="your-api-key"
export ARIZE_PROJECT_NAME="bird-knowledge-agent"
npm run dev
```

Tracing is opt-in. Without Arize or OTLP environment variables, the app starts
normally and logs that tracing is disabled.

---

## API

### `POST /chat`

```bash
curl -s localhost:3000/chat \
  -H 'content-type: application/json' \
  -d '{"message":"describe the kea","history":[]}'
```

Response envelope:

```json
{
  "answer": "...",
  "sources": ["lookup_bird_kb", "wikipedia:Kea"],
  "species": ["Kea"],
  "confidence": 0.95,
  "steps": [
    { "stage": "classify", "summary": "...", "tool_calls": [] },
    { "stage": "research", "summary": "...", "tool_calls": [{ "name": "lookup_bird_kb", "input": {...}, "preview": "..." }] },
    { "stage": "verify", "summary": "...", "tool_calls": [] },
    { "stage": "compose", "summary": "...", "tool_calls": [] }
  ]
}
```

### `GET /health`

```json
{ "status": "ok" }
```

---

## Tools

| Tool | Kind | Notes |
|---|---|---|
| `lookup_bird_kb` | Deterministic KB | ~18 curated species |
| `search_wikipedia` | Network | Keyless MediaWiki search |
| `fetch_wikipedia_summary` | Network | Keyless REST summary |
| `get_taxonomy` | Deterministic KB | Family / order |
| `find_similar_birds` | Stub | Intentionally returns a placeholder |

Only `stage_research` exposes the tool schemas.

---

## Intentional pitfalls (for later observability testing)

- **No max-iteration cap** in the research tool loop
- **Brittle JSON parsing** (`raw` → fenced ```json → first `{…}` span)
- **Generic 500 message** — `"Sorry, something went wrong."`
- **Stub tool** `find_similar_birds`
- **Silent Wikipedia failures** — returned as tool text, not raised
- **Magic-number confidence** in `stage_verify` (e.g. KB hit → `0.9`)
- **Hardcoded `MODEL`** in `llm.ts` and no response caching
- **Hallucination surface** when KB misses and Wikipedia is thin

---

## Tracing

The app initializes OpenTelemetry in [src/tracing.ts](./src/tracing.ts) before
the Anthropic client is imported. It uses:

- Anthropic OpenInference auto-instrumentation for `messages.create` LLM spans
- Manual AGENT / CHAIN spans for `runPipeline` and the four pipeline stages
- Manual TOOL spans for KB and Wikipedia calls inside the research tool loop
- OpenInference semantic attributes for inputs, outputs, graph nodes, tool calls,
  model metadata, project name, and confidence/debug summaries

Set `ARIZE_TRACING_CONSOLE=true` if you want to inspect span payloads locally
without sending them to Arize AX.

---

## Prompt versioning

See [AGENTS.md](./AGENTS.md). Never edit an existing version — add a new one and
flip `active`.
