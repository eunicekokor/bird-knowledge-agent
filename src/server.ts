/**
 * Express server for the Bird Knowledge Agent chat UI.
 */

import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { UserFacingError } from "./agent/errors.js";
import { runPipeline } from "./agent/pipeline.js";
import { ChatRequestSchema } from "./agent/schemas.js";
import { initializeTracing, shutdownTracing } from "./agent/tracing.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.join(__dirname, "..", "public");

initializeTracing();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(publicDir));

app.get("/", (_req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.post("/chat", async (req, res) => {
  const parsed = ChatRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({
      error: parsed.error.issues[0]?.message ?? "Invalid request body",
    });
    return;
  }

  const { message, history } = parsed.data;
  try {
    const result = await runPipeline(message, history);
    res.json(result);
  } catch (err) {
    if (err instanceof UserFacingError) {
      res.status(422).json({ error: err.message });
      return;
    }
    console.error("[server] pipeline error:", err);
    // Deliberately vague 500 — classic LLM-app pitfall
    res.status(500).json({ error: "Sorry, something went wrong." });
  }
});

app.listen(PORT, () => {
  console.log(`Bird Knowledge Agent listening on http://localhost:${PORT}`);
  if (!process.env.ANTHROPIC_API_KEY) {
    console.warn("[server] ANTHROPIC_API_KEY is not set — chat requests will fail.");
  }
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    shutdownTracing()
      .catch((err) => {
        console.error("[tracing] shutdown error:", err);
      })
      .finally(() => {
        process.exit(0);
      });
  });
}
