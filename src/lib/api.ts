export interface ResolveResult {
  query: string;
  geojson: GeoJSON.Feature;
  bounds: [number, number, number, number];
  area_km2: number;
  geometry_type: string;
  steps: StepInfo[];
}

export interface StepInfo {
  tool?: string;
  args?: Record<string, unknown>;
  message?: string;
  type?: string;
}

/** Structured error detail carried by SSE error events and HTTP error bodies. */
export interface ErrorDetail {
  code?: string;
  candidates?: unknown[];
  [key: string]: unknown;
}

/**
 * Human-readable text for known backend error codes. The backend emits these
 * as structured details ({"code": "no_match"} on SSE, {"detail": {...}} on
 * HTTP). Unknown codes and unexpected shapes must never leak internals into
 * the UI, so they fall back to safe generic text.
 */
const ERROR_MESSAGES: Record<string, string> = {
  no_match:
    'No matching place found. Check the spelling, or add a region such as "Springfield, Illinois".',
  timeout:
    "The request took too long to resolve. Try a narrower query and search again.",
  invalid_request:
    "That request could not be understood. Try rephrasing your query.",
  unsupported_route:
    "This type of request is not supported yet. Try asking for a place or region.",
  ambiguous:
    "Multiple places match that name. Refine your query (for example by adding a state or country) to select one — nothing was chosen automatically.",
  quota: "Rate limit reached. Wait a moment and try again.",
  busy: "The resolver is busy with other requests. Please try again shortly.",
  unauthorized: "This service requires an access key.",
  data_unavailable:
    "The map data is not available right now. Please try again later.",
};

const GENERIC_ERROR =
  "Something went wrong while resolving your query. Please try again.";

/**
 * Turn an error detail (structured object, legacy string, or anything else)
 * into a safe, human-readable message. String details are shown as-is for
 * backward compatibility with older backends that sent plain text, except for
 * known short codes, which get friendlier wording.
 */
export function errorMessage(
  detail: unknown,
  fallback: string = GENERIC_ERROR,
): string {
  if (typeof detail === "string") {
    return ERROR_MESSAGES[detail] ?? detail;
  }
  if (detail && typeof detail === "object") {
    const code = (detail as ErrorDetail).code;
    if (typeof code === "string") {
      const message = ERROR_MESSAGES[code];
      if (message) return message;
    }
  }
  return fallback;
}

function httpErrorMessage(res: Response, body: unknown): string {
  const detail =
    body && typeof body === "object" && "detail" in (body as Record<string, unknown>)
      ? (body as Record<string, unknown>).detail
      : body;
  return errorMessage(detail, `Request failed (HTTP ${res.status})`);
}

async function errorFromResponse(res: Response): Promise<Error> {
  const body = await res.json().catch(() => null);
  return new Error(httpErrorMessage(res, body));
}

export async function resolveSync(
  query: string,
  signal?: AbortSignal,
): Promise<ResolveResult> {
  const res = await fetch("/api/resolve", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
    signal,
  });
  if (!res.ok) {
    throw await errorFromResponse(res);
  }
  return res.json();
}

export async function resolveStream(
  query: string,
  onStep: (step: StepInfo) => void,
  signal?: AbortSignal,
): Promise<ResolveResult> {
  const res = await fetch("/api/resolve/stream", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
    signal,
  });
  if (!res.ok) {
    throw await errorFromResponse(res);
  }

  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let result: ResolveResult | null = null;
  let errorMsg: unknown = null;

  const parseEvents = () => {
    // FastAPI emits CRLF. Split the accumulated buffer so chunk boundaries
    // between CR and LF cannot turn a single line ending into an event.
    const parts = buffer.split(/\r?\n\r?\n/);
    buffer = parts.pop()!;
    for (const part of parts) {
      let eventType = "message";
      let data = "";
      for (const line of part.split("\n")) {
        if (line.startsWith("event:")) eventType = line.slice(6).trim();
        else if (line.startsWith("data:")) data = line.slice(5).trim();
      }
      if (!data) continue;
      if (eventType === "step") onStep(JSON.parse(data));
      else if (eventType === "result") result = JSON.parse(data);
      else if (eventType === "error") {
        try {
          errorMsg = JSON.parse(data);
        } catch {
          errorMsg = data; // non-JSON payload: surface it verbatim
        }
      }
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (value) buffer += decoder.decode(value, { stream: true });
    if (done) buffer += decoder.decode();
    parseEvents();
    if (done) break;
  }

  if (buffer.trim()) {
    buffer += "\n\n";
    parseEvents();
  }

  if (errorMsg !== null) throw new Error(errorMessage(errorMsg));
  if (!result) throw new Error("Stream ended without a result");
  return result;
}
