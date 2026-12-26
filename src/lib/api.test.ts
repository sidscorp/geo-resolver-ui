import { afterEach, describe, expect, it, vi } from "vitest";
import { errorMessage, resolveStream, resolveSync } from "./api";
import type { StepInfo } from "./api";

/** Build a fetch Response whose body is an SSE stream of the given events. */
function sseResponse(events: string[], status = 200): Response {
  return new Response(
    events.map((event) => `${event}\n\n`).join(""),
    { status },
  );
}

const RESULT_PAYLOAD = {
  query: "Lake Tahoe",
  geojson: { type: "Feature", geometry: null, properties: {} },
  bounds: [-120.2, 38.9, -119.9, 39.2],
  area_km2: 496,
  geometry_type: "Polygon",
  steps: [],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

it("delivers a live step before the result when CRLF spans chunks", async () => {
  const encoder = new TextEncoder();
  let controller: ReadableStreamDefaultController<Uint8Array>;
  const stream = new ReadableStream({
    start(source) {
      controller = source;
      source.enqueue(encoder.encode('event: step\r\ndata: {"message":"found"}\r\n\r'));
      source.enqueue(encoder.encode('\n'));
    },
  });
  vi.stubGlobal("fetch", async () => new Response(stream));
  const onStep = vi.fn();
  const pending = resolveStream("Lake Tahoe", onStep);
  await vi.waitFor(() => expect(onStep).toHaveBeenCalledWith({ message: "found" }));
  controller!.enqueue(encoder.encode('event: result\r\ndata: ' + JSON.stringify(RESULT_PAYLOAD) + '\r\n\r\n'));
  controller!.close();
  expect(await pending).toEqual(RESULT_PAYLOAD);
});

describe("errorMessage", () => {
  it("maps structured codes to human-readable messages", () => {
    expect(errorMessage({ code: "no_match" })).toMatch(/no matching place/i);
    expect(errorMessage({ code: "timeout" })).toMatch(/took too long/i);
    expect(errorMessage({ code: "invalid_request" })).toMatch(
      /could not be understood/i,
    );
    expect(errorMessage({ code: "unsupported_route" })).toMatch(
      /not supported/i,
    );
  });

  it("explains ambiguity and never selects a candidate silently", () => {
    const detail = {
      code: "ambiguous",
      candidates: [{ id: "a" }, { id: "b" }],
    };
    const message = errorMessage(detail);
    expect(message).toMatch(/multiple places/i);
    expect(message).toMatch(/select one/i);
    // The candidates must not be collapsed into a silent choice.
    expect(message).not.toMatch(/"id"/);
  });

  it("passes legacy human-readable string details through", () => {
    expect(errorMessage("California matched several states")).toBe(
      "California matched several states",
    );
  });

  it("maps legacy string-valued short codes", () => {
    expect(errorMessage("no_match")).toMatch(/no matching place/i);
    expect(errorMessage("timeout")).toMatch(/took too long/i);
  });

  it("never exposes internals for unknown error objects", () => {
    const message = errorMessage({
      code: "catalog_internal",
      detail: "Binder Error: column xyz does not exist",
    });
    expect(message).toMatch(/something went wrong/i);
    expect(message).not.toContain("Binder Error");
  });

  it("uses a safe fallback for non-string, non-object details", () => {
    expect(errorMessage(42)).toMatch(/something went wrong/i);
    expect(errorMessage(null)).toMatch(/something went wrong/i);
  });
});

describe("resolveSync HTTP error handling", () => {
  it("maps structured FastAPI error details", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ detail: { code: "invalid_request" } }), {
            status: 422,
          }),
      ),
    );
    await expect(resolveSync("!!!")).rejects.toThrow(/could not be understood/i);
  });

  it("maps structured ambiguous details without selecting", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({ detail: { code: "ambiguous", candidates: [1, 2] } }),
            { status: 409 },
          ),
      ),
    );
    await expect(resolveSync("Springfield")).rejects.toThrow(
      /multiple places match/i,
    );
  });

  it("passes legacy string-valued details through", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ detail: "Quota exhausted for today" }), {
            status: 429,
          }),
      ),
    );
    await expect(resolveSync("x")).rejects.toThrow("Quota exhausted for today");
  });

  it("stays safe when the error body is not JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("<html>Bad Gateway</html>", { status: 502 })),
    );
    await expect(resolveSync("x")).rejects.toThrow(/HTTP 502/);
  });
});

describe("resolveStream SSE error handling", () => {
  it.each([
    ["no_match", /no matching place/i],
    ["timeout", /took too long/i],
    ["invalid_request", /could not be understood/i],
    ["unsupported_route", /not supported/i],
  ])("maps structured %s error events", async (code, expected) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => sseResponse([`event: error\ndata: {"code":"${code}"}`])),
    );
    await expect(resolveStream("x", () => {})).rejects.toThrow(expected);
  });

  it("explains ambiguous SSE errors without choosing a candidate", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          sseResponse([
            'event: error\ndata: {"code":"ambiguous","candidates":[{"id":"a"},{"id":"b"}]}',
          ]),
      ),
    );
    await expect(resolveStream("x", () => {})).rejects.toThrow(
      /multiple places match/i,
    );
  });

  it("passes legacy string SSE payloads through", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          sseResponse([
            `event: error\ndata: ${JSON.stringify("Could not resolve query")}`,
          ]),
      ),
    );
    await expect(resolveStream("x", () => {})).rejects.toThrow(
      "Could not resolve query",
    );
  });

  it("hides internals from unknown structured SSE errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          sseResponse([
            'event: error\ndata: {"code":"mystery","traceback":"IO Error: /data/secret.duckdb"}',
          ]),
      ),
    );
    await expect(resolveStream("x", () => {})).rejects.toThrow(
      /something went wrong/i,
    );
  });

  it("reports a stream that ends without a result", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => sseResponse(['event: step\ndata: {"type":"search"}'])),
    );
    const steps: StepInfo[] = [];
    await expect(resolveStream("x", (s) => steps.push(s))).rejects.toThrow(
      /without a result/i,
    );
    expect(steps).toHaveLength(1);
  });

  it("still delivers steps and the final result on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          sseResponse([
            'event: step\ndata: {"type":"search","message":"looking up"}',
            `event: result\ndata: ${JSON.stringify(RESULT_PAYLOAD)}`,
          ]),
      ),
    );
    const steps: StepInfo[] = [];
    const result = await resolveStream("Lake Tahoe", (s) => steps.push(s));
    expect(steps).toEqual([{ type: "search", message: "looking up" }]);
    expect(result.query).toBe("Lake Tahoe");
    expect(result.bounds).toEqual([-120.2, 38.9, -119.9, 39.2]);
  });
});
