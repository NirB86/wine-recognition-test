// What the server does with a request from the app, shared by both ways of running it:
// the Supabase function (supabase/functions/claude) and the Vercel function (api/claude.ts).
//
//   { task: "label", image: "<base64 jpeg>" }  -> LabelReading
//   { task: "summary", wine: {...} }           -> { text }
//
// Settings: ANTHROPIC_API_KEY; optional CLAUDE_MODEL (default claude-opus-5-5) and CLAUDE_EFFORT
// (default low: answers in a shop should come fast; raise it if labels are misread).
import Anthropic from "@anthropic-ai/sdk";
import { LABEL_PROMPT, LABEL_SCHEMA, SUMMARY_PROMPT } from "../lib/prompts";

export type ServerEnv = (name: string) => string | undefined;

let client: { key: string; c: Anthropic } | null = null;

async function ask(env: ServerEnv, content: Anthropic.Beta.Messages.BetaContentBlockParam[], format?: object) {
  const key = env("ANTHROPIC_API_KEY")!;
  if (client?.key !== key) client = { key, c: new Anthropic({ apiKey: key }) };
  const effort = (env("CLAUDE_EFFORT") || "low") as "low" | "medium" | "high";
  const res = await client.c.beta.messages.create({
    model: env("CLAUDE_MODEL") || "claude-opus-5-5",
    max_tokens: 16000,
    output_config: format ? { effort, format: { type: "json_schema", schema: format } } : { effort },
    // If a safety classifier declines, the API retries on a suitable model within the same call.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    messages: [{ role: "user", content }],
  } as Anthropic.Beta.Messages.MessageCreateParamsNonStreaming);
  if (res.stop_reason === "refusal") throw new Error("The model declined this request.");
  const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
  if (!text) throw new Error(`Empty answer (stop reason: ${res.stop_reason})`);
  return text;
}

/** Answer one request that has already passed the caller's access check. */
export async function handle(request: Request, env: ServerEnv, headers: Record<string, string> = {}): Promise<Response> {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...headers, "content-type": "application/json" } });
  // No key: Claude is switched off for this site (the free setup). The app then reads labels on the phone.
  if (!env("ANTHROPIC_API_KEY")) return json({ error: "Claude isn't turned on for this site.", code: "not_configured" }, 503);

  let body: { task?: string; image?: string; wine?: Record<string, unknown>; lang?: string };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Bad request." }, 400);
  }
  try {
    if (body.task === "label" && typeof body.image === "string") {
      if (body.image.length > 6_000_000) return json({ error: "Image too large." }, 413);
      const text = await ask(env, [
        { type: "image", source: { type: "base64", media_type: "image/jpeg", data: body.image } },
        { type: "text", text: LABEL_PROMPT },
      ], LABEL_SCHEMA);
      return json(JSON.parse(text));
    }
    if (body.task === "summary" && body.wine && typeof body.wine === "object") {
      const w = body.wine;
      const wine = { name: w.name, winery: w.winery, region: w.region, country: w.country, type: w.type, grapes: w.grapes, vintage: w.vintage };
      const lang = ["en", "he", "es", "fr"].includes(String(body.lang)) ? String(body.lang) : "en";
      return json({ text: await ask(env, [{ type: "text", text: SUMMARY_PROMPT(wine, lang) }]) });
    }
    return json({ error: "Unknown task." }, 400);
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return json({ error: "Server's Claude API key is not valid." }, 502);
    if (e instanceof Anthropic.RateLimitError) return json({ error: "Too many requests, try again in a minute." }, 429);
    if (e instanceof Anthropic.APIError) return json({ error: `Claude API error ${e.status ?? ""}` }, 502);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
}
