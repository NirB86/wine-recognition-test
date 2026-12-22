// The server function, with the Claude API replaced by a fake fetch (no key needed).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const reading = {
  producer: "Casa Valduga", wine_name: "Origem Merlot", vintage: 2019, country: "Brazil", region: "",
  wine_type: "Red", grapes: ["Merlot"], visible_text: ["CASA VALDUGA"], confidence: "high",
};
let sent: { url: string; headers: Headers; body: any }[] = [];

function claudeReply(text: string, stop_reason = "end_turn") {
  return new Response(JSON.stringify({
    id: "msg_test", type: "message", role: "assistant", model: "test", content: [{ type: "text", text }],
    stop_reason, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 },
  }), { status: 200, headers: { "content-type": "application/json" } });
}

beforeEach(() => {
  vi.resetModules();
  sent = [];
  process.env.APP_PASSCODE = "pw";
  process.env.ANTHROPIC_API_KEY = "test-key";
  delete process.env.CLAUDE_EFFORT;
  delete process.env.CLAUDE_MODEL;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    sent.push({ url: String(url), headers: new Headers(init.headers), body: JSON.parse(String(init.body)) });
    return claudeReply(sent.at(-1)!.body.output_config?.format ? JSON.stringify(reading) : "A summary.");
  }));
});
afterEach(() => vi.unstubAllGlobals());

const call = async (body: unknown, pass = "pw") => {
  const { POST } = await import("../api/claude");
  return POST(new Request("http://x/api/claude", { method: "POST", headers: { "x-app-passcode": pass }, body: JSON.stringify(body) }));
};

describe("api/claude", () => {
  it("rejects a wrong passcode without calling Claude", async () => {
    expect((await call({ task: "label", image: "x" }, "nope")).status).toBe(401);
    expect(sent).toHaveLength(0);
  });

  it("says Claude is off when there's no API key (the free setup)", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const r = await call({ task: "label", image: "x" });
    expect(r.status).toBe(503);
    expect((await r.json()).code).toBe("not_configured");
  });

  it("reads a label with structured output", async () => {
    const r = await call({ task: "label", image: "aGVsbG8=" });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual(reading);
    const req = sent[0];
    expect(req.url).toMatch(/\/v1\/messages/);
    expect(req.body.messages[0].content[0]).toMatchObject({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: "aGVsbG8=" } });
    expect(req.body.output_config.format.type).toBe("json_schema");
    expect(req.body.output_config.effort).toBe("low");
  });

  it("writes a summary as plain text", async () => {
    const r = await call({ task: "summary", wine: { name: "Origem Merlot", winery: "Casa Valduga" } });
    expect(await r.json()).toEqual({ text: "A summary." });
    expect(sent[0].body.output_config?.format).toBeUndefined();
  });

  it("rejects unknown tasks", async () => {
    expect((await call({ task: "other" })).status).toBe(400);
  });
});
