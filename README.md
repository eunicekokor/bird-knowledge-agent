# Bird Knowledge Agent

A multi-stage TypeScript / Node bird Q&A agent with a chat UI. Answers questions
about birds around the world using a curated in-repo knowledge base plus keyless
Wikipedia APIs.

**Purpose:** a realistic, multi-step LLM application — multiple Claude calls,
real tool calls, and authentic LLM-application pitfalls — that serves as a
target for observability / tracing instrumentation experiments.

Sibling of [`grocery-nutrition-agent`](../grocery-nutrition-agent) (Python /
FastAPI), but here: **TypeScript**, chat-first, hybrid bird data, fixed
pipeline, with Arize AX tracing available when credentials are configured.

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
| `ARIZE_SPACE_ID` | No | Arize AX Space ID. Required only to enable tracing |
| `ARIZE_API_KEY` | No | Arize AX API key. Required only to enable tracing |
| `ARIZE_PROJECT_NAME` | No | Arize project name (default `bird-knowledge-agent`) |
| `ARIZE_TRACING_ENABLED` | No | Set to `false` to force-disable tracing |
| `ARIZE_OTEL_ENDPOINT` | No | OTLP traces endpoint (default US: `https://otlp.arize.com/v1/traces`) |

No Wikipedia API key is required.

### Arize AX tracing

Tracing is disabled unless both `ARIZE_SPACE_ID` and `ARIZE_API_KEY` are set.
When enabled, the app sends OpenTelemetry traces to Arize AX with OpenInference
span kinds:

```
bird.pipeline          AGENT
  → stage_classify     CHAIN
    → anthropic.messages.create  LLM
  → stage_research     CHAIN
    → anthropic.messages.create  LLM
    → tool.lookup_bird_kb        TOOL
    → tool.search_wikipedia      TOOL
  → stage_verify       CHAIN
  → stage_compose      CHAIN
    → anthropic.messages.create  LLM
```

For EU or CA Arize spaces, set `ARIZE_OTEL_ENDPOINT` to the matching regional
endpoint shown in `.env.example`.

### 3. Run

```bash
npm run dev
# → http://localhost:3000
```

Production-style (no watch):

```bash
npm start
```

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

## Prompt versioning

See [AGENTS.md](./AGENTS.md). Never edit an existing version — add a new one and
flip `active`.

---

## Instrumentation

The app includes credential-gated Arize AX tracing using OpenTelemetry and
OpenInference semantic conventions. Without Arize credentials, it remains usable
as a local demo and logs that tracing is disabled.
