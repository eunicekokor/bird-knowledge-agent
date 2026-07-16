import Anthropic from "@anthropic-ai/sdk";
import { AnthropicInstrumentation } from "@arizeai/openinference-instrumentation-anthropic";
import {
  MimeType,
  OpenInferenceSpanKind,
  SEMRESATTRS_PROJECT_NAME,
  SemanticConventions,
} from "@arizeai/openinference-semantic-conventions";
import {
  SpanKind,
  SpanStatusCode,
  trace,
  type Attributes,
  type Span,
} from "@opentelemetry/api";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-proto";
import { NodeSDK, resources } from "@opentelemetry/sdk-node";
import {
  BatchSpanProcessor,
  ConsoleSpanExporter,
  SimpleSpanProcessor,
  type SpanProcessor,
} from "@opentelemetry/sdk-trace-node";
import { ATTR_SERVICE_NAME } from "@opentelemetry/semantic-conventions";

const SERVICE_NAME = "bird-knowledge-agent";
const DEFAULT_ARIZE_HTTPS_ENDPOINT = "https://otlp.arize.com/v1/traces";
const MAX_ATTRIBUTE_VALUE_LENGTH = 8_000;

const tracer = trace.getTracer(SERVICE_NAME);

let sdk: NodeSDK | null = null;

export { MimeType, OpenInferenceSpanKind, SemanticConventions };

function envFlag(name: string): boolean | undefined {
  const value = process.env[name];
  if (value == null || value.trim() === "") return undefined;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

function parseHeaders(raw: string | undefined): Record<string, string> {
  if (!raw) return {};
  return Object.fromEntries(
    raw
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const [key, ...valueParts] = part.split("=");
        return [key.trim(), valueParts.join("=").trim()];
      })
      .filter(([key, value]) => key && value),
  );
}

function truncate(value: string, maxLength = MAX_ATTRIBUTE_VALUE_LENGTH): string {
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength)}...[truncated ${value.length - maxLength} chars]`;
}

export function safeJson(value: unknown, maxLength = MAX_ATTRIBUTE_VALUE_LENGTH): string {
  try {
    return truncate(JSON.stringify(value), maxLength);
  } catch (err) {
    return JSON.stringify({
      error: "Value could not be JSON serialized for tracing.",
      message: err instanceof Error ? err.message : String(err),
    });
  }
}

export function inputJson(value: unknown): Attributes {
  return {
    [SemanticConventions.INPUT_VALUE]: safeJson(value),
    [SemanticConventions.INPUT_MIME_TYPE]: MimeType.JSON,
  };
}

export function inputText(value: string): Attributes {
  return {
    [SemanticConventions.INPUT_VALUE]: truncate(value),
    [SemanticConventions.INPUT_MIME_TYPE]: MimeType.TEXT,
  };
}

export function outputJson(value: unknown): Attributes {
  return {
    [SemanticConventions.OUTPUT_VALUE]: safeJson(value),
    [SemanticConventions.OUTPUT_MIME_TYPE]: MimeType.JSON,
  };
}

export function outputText(value: string): Attributes {
  return {
    [SemanticConventions.OUTPUT_VALUE]: truncate(value),
    [SemanticConventions.OUTPUT_MIME_TYPE]: MimeType.TEXT,
  };
}

function arizeHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  if (process.env.ARIZE_SPACE_ID) {
    headers.space_id = process.env.ARIZE_SPACE_ID;
  }
  if (process.env.ARIZE_API_KEY) {
    headers.api_key = process.env.ARIZE_API_KEY;
  }

  return {
    ...headers,
    ...parseHeaders(process.env.ARIZE_OTLP_HEADERS),
    ...parseHeaders(process.env.OTEL_EXPORTER_OTLP_HEADERS),
  };
}

function traceConfigFromEnv():
  | NonNullable<ConstructorParameters<typeof AnthropicInstrumentation>[0]>["traceConfig"]
  | undefined {
  const hideInputs = envFlag("ARIZE_HIDE_INPUTS");
  const hideOutputs = envFlag("ARIZE_HIDE_OUTPUTS");
  const config: NonNullable<
    NonNullable<ConstructorParameters<typeof AnthropicInstrumentation>[0]>["traceConfig"]
  > = {};

  if (hideInputs !== undefined) config.hideInputs = hideInputs;
  if (hideOutputs !== undefined) config.hideOutputs = hideOutputs;
  return Object.keys(config).length > 0 ? config : undefined;
}

function shouldEnableTracing(): boolean {
  const explicit = envFlag("ARIZE_TRACING_ENABLED");
  if (explicit !== undefined) return explicit;

  return Boolean(
    process.env.ARIZE_API_KEY ||
      process.env.ARIZE_SPACE_ID ||
      process.env.ARIZE_COLLECTOR_ENDPOINT ||
      process.env.OTEL_EXPORTER_OTLP_ENDPOINT ||
      process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT ||
      envFlag("ARIZE_TRACING_CONSOLE"),
  );
}

function buildSpanProcessors(): SpanProcessor[] {
  const processors: SpanProcessor[] = [];
  const endpoint =
    process.env.ARIZE_COLLECTOR_ENDPOINT ||
    process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT ||
    (process.env.ARIZE_API_KEY && process.env.ARIZE_SPACE_ID
      ? DEFAULT_ARIZE_HTTPS_ENDPOINT
      : undefined);

  if (
    endpoint ||
    process.env.OTEL_EXPORTER_OTLP_ENDPOINT ||
    process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT
  ) {
    const exporter = new OTLPTraceExporter({
      ...(endpoint ? { url: endpoint } : {}),
      headers: arizeHeaders(),
    });
    const useSimpleProcessor = envFlag("ARIZE_TRACING_SIMPLE_PROCESSOR") ?? false;
    processors.push(
      useSimpleProcessor
        ? new SimpleSpanProcessor(exporter)
        : new BatchSpanProcessor(exporter),
    );
  }

  if (envFlag("ARIZE_TRACING_CONSOLE")) {
    processors.push(new SimpleSpanProcessor(new ConsoleSpanExporter()));
  }

  return processors;
}

function initializeTracing(): void {
  if (!shouldEnableTracing()) {
    console.log("[tracing] disabled; set ARIZE_API_KEY and ARIZE_SPACE_ID to export spans.");
    return;
  }

  const spanProcessors = buildSpanProcessors();
  if (spanProcessors.length === 0) {
    console.warn("[tracing] enabled, but no span processor was configured.");
    return;
  }

  const projectName = process.env.ARIZE_PROJECT_NAME || SERVICE_NAME;
  const instrumentation = new AnthropicInstrumentation({
    traceConfig: traceConfigFromEnv(),
  });

  instrumentation.manuallyInstrument(Anthropic);

  sdk = new NodeSDK({
    spanProcessors,
    resource: new resources.Resource({
      [ATTR_SERVICE_NAME]: SERVICE_NAME,
      [SEMRESATTRS_PROJECT_NAME]: projectName,
    }),
    instrumentations: [instrumentation],
  });
  sdk.start();
  console.log(`[tracing] Arize/OpenInference tracing initialized for ${projectName}.`);
}

function recordError(span: Span, err: unknown): void {
  span.recordException(err as Error);
  span.setStatus({
    code: SpanStatusCode.ERROR,
    message: err instanceof Error ? err.message : String(err),
  });
}

export async function traceAsync<T>(
  name: string,
  kind: OpenInferenceSpanKind,
  attributes: Attributes,
  fn: (span: Span) => Promise<T>,
): Promise<T> {
  return tracer.startActiveSpan(
    name,
    {
      kind: SpanKind.INTERNAL,
      attributes: {
        [SemanticConventions.OPENINFERENCE_SPAN_KIND]: kind,
        ...attributes,
      },
    },
    async (span) => {
      try {
        const result = await fn(span);
        span.setStatus({ code: SpanStatusCode.OK });
        return result;
      } catch (err) {
        recordError(span, err);
        throw err;
      } finally {
        span.end();
      }
    },
  );
}

export function traceSync<T>(
  name: string,
  kind: OpenInferenceSpanKind,
  attributes: Attributes,
  fn: (span: Span) => T,
): T {
  return tracer.startActiveSpan(
    name,
    {
      kind: SpanKind.INTERNAL,
      attributes: {
        [SemanticConventions.OPENINFERENCE_SPAN_KIND]: kind,
        ...attributes,
      },
    },
    (span) => {
      try {
        const result = fn(span);
        span.setStatus({ code: SpanStatusCode.OK });
        return result;
      } catch (err) {
        recordError(span, err);
        throw err;
      } finally {
        span.end();
      }
    },
  );
}

export async function shutdownTracing(): Promise<void> {
  if (!sdk) return;
  await sdk.shutdown();
  sdk = null;
}

initializeTracing();
