import {
  SpanStatusCode,
  trace,
  type Span,
  type SpanAttributeValue,
} from "@opentelemetry/api";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-proto";
import { Resource } from "@opentelemetry/resources";
import { SimpleSpanProcessor } from "@opentelemetry/sdk-trace-base";
import { NodeTracerProvider } from "@opentelemetry/sdk-trace-node";
import { ATTR_SERVICE_NAME } from "@opentelemetry/semantic-conventions";
import {
  INPUT_VALUE,
  LLM_FINISH_REASON,
  LLM_MODEL_NAME,
  LLM_PROVIDER,
  LLM_TOKEN_COUNT_COMPLETION,
  LLM_TOKEN_COUNT_PROMPT,
  LLM_TOKEN_COUNT_TOTAL,
  OpenInferenceSpanKind,
  OUTPUT_VALUE,
  SemanticConventions,
  SEMRESATTRS_PROJECT_NAME,
  TOOL_NAME,
} from "@arizeai/openinference-semantic-conventions";

const SERVICE_NAME = "bird-knowledge-agent";
const DEFAULT_ENDPOINT = "https://otlp.arize.com/v1/traces";
const MAX_ATTRIBUTE_CHARS = 12_000;

let provider: NodeTracerProvider | null = null;
let initialized = false;

export const tracer = trace.getTracer(SERVICE_NAME);

export function initializeTracing(): void {
  if (initialized) return;
  initialized = true;

  if (process.env.ARIZE_TRACING_ENABLED === "false") {
    console.log("[tracing] Arize tracing disabled by ARIZE_TRACING_ENABLED=false.");
    return;
  }

  const spaceId = process.env.ARIZE_SPACE_ID;
  const apiKey = process.env.ARIZE_API_KEY;
  if (!spaceId || !apiKey) {
    console.log(
      "[tracing] Arize tracing disabled. Set ARIZE_SPACE_ID and ARIZE_API_KEY to enable.",
    );
    return;
  }

  const projectName = process.env.ARIZE_PROJECT_NAME || SERVICE_NAME;
  const endpoint = process.env.ARIZE_OTEL_ENDPOINT || DEFAULT_ENDPOINT;

  provider = new NodeTracerProvider({
    resource: new Resource({
      [ATTR_SERVICE_NAME]: SERVICE_NAME,
      [SEMRESATTRS_PROJECT_NAME]: projectName,
    }),
    spanProcessors: [
      new SimpleSpanProcessor(
        new OTLPTraceExporter({
          url: endpoint,
          headers: {
            "arize-space-id": spaceId,
            "arize-api-key": apiKey,
          },
        }),
      ),
    ],
  });

  provider.register();
  console.log(`[tracing] Arize tracing enabled for project "${projectName}".`);
}

export async function shutdownTracing(): Promise<void> {
  if (!provider) return;
  await provider.shutdown();
  provider = null;
}

export async function traced<T>(
  name: string,
  kind: OpenInferenceSpanKind,
  attributes: Record<string, SpanAttributeValue | undefined>,
  fn: (span: Span) => Promise<T>,
): Promise<T> {
  return tracer.startActiveSpan(name, (span) => {
    span.setAttribute(SemanticConventions.OPENINFERENCE_SPAN_KIND, kind);
    setAttributes(span, attributes);

    return Promise.resolve()
      .then(() => fn(span))
      .then((result) => {
        span.setStatus({ code: SpanStatusCode.OK });
        return result;
      })
      .catch((err: unknown) => {
        span.recordException(normalizeError(err));
        span.setStatus({
          code: SpanStatusCode.ERROR,
          message: err instanceof Error ? err.message : String(err),
        });
        throw err;
      })
      .finally(() => {
        span.end();
      });
  });
}

export function tracedSync<T>(
  name: string,
  kind: OpenInferenceSpanKind,
  attributes: Record<string, SpanAttributeValue | undefined>,
  fn: (span: Span) => T,
): T {
  return tracer.startActiveSpan(name, (span) => {
    span.setAttribute(SemanticConventions.OPENINFERENCE_SPAN_KIND, kind);
    setAttributes(span, attributes);

    try {
      const result = fn(span);
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (err) {
      span.recordException(normalizeError(err));
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: err instanceof Error ? err.message : String(err),
      });
      throw err;
    } finally {
      span.end();
    }
  });
}

export function serializeAttribute(value: unknown): string {
  const text =
    typeof value === "string" ? value : JSON.stringify(value, jsonReplacer);
  if (text.length <= MAX_ATTRIBUTE_CHARS) return text;
  return `${text.slice(0, MAX_ATTRIBUTE_CHARS)}... [truncated]`;
}

export function setInput(span: Span, value: unknown): void {
  span.setAttribute(INPUT_VALUE, serializeAttribute(value));
}

export function setOutput(span: Span, value: unknown): void {
  span.setAttribute(OUTPUT_VALUE, serializeAttribute(value));
}

export function setLlmAttributes(
  span: Span,
  attributes: {
    model: string;
    provider?: string;
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
    finishReason?: string | null;
  },
): void {
  span.setAttribute(LLM_MODEL_NAME, attributes.model);
  span.setAttribute(LLM_PROVIDER, attributes.provider ?? "anthropic");
  setOptionalNumber(span, LLM_TOKEN_COUNT_PROMPT, attributes.promptTokens);
  setOptionalNumber(span, LLM_TOKEN_COUNT_COMPLETION, attributes.completionTokens);
  setOptionalNumber(span, LLM_TOKEN_COUNT_TOTAL, attributes.totalTokens);
  if (attributes.finishReason) {
    span.setAttribute(LLM_FINISH_REASON, attributes.finishReason);
  }
}

export function setToolName(span: Span, name: string): void {
  span.setAttribute(TOOL_NAME, name);
}

export { INPUT_VALUE, OpenInferenceSpanKind, OUTPUT_VALUE };

function setAttributes(
  span: Span,
  attributes: Record<string, SpanAttributeValue | undefined>,
): void {
  for (const [key, value] of Object.entries(attributes)) {
    if (value !== undefined) {
      span.setAttribute(key, value);
    }
  }
}

function setOptionalNumber(
  span: Span,
  key: string,
  value: number | undefined,
): void {
  if (typeof value === "number") {
    span.setAttribute(key, value);
  }
}

function normalizeError(err: unknown): Error {
  if (err instanceof Error) return err;
  return new Error(String(err));
}

function jsonReplacer(_key: string, value: unknown): unknown {
  if (typeof value === "bigint") {
    return value.toString();
  }
  return value;
}
