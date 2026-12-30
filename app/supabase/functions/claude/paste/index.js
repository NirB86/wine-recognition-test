// src/server/claude.ts
import Anthropic from "npm:@anthropic-ai/sdk@1.24.0";

// src/lib/prompts.ts
var LABEL_PROMPT = `This should be a photo of a wine bottle or wine label. Read it and fill in the fields.

- is_wine: false when it is not a wine bottle or wine label (water, beer, juice, spirits, oil, food,
  anything else); then leave the other fields empty. Fortified and sparkling wines are wine.

- producer: the winery, estate, domaine, ch\xE2teau or brand that makes the wine, as printed.
- wine_name: the wine's own name (cuv\xE9e / line / product name), without the producer's name.
  If the label has no separate name, use what identifies the wine, e.g. the grape or appellation
  ("Merlot", "Sancerre Ros\xE9").
- vintage: the harvest year only if it is printed and readable on this label. Never guess;
  use null when you cannot read it.
- Fill country, region (appellation), wine_type and grapes only from what the label shows or
  makes certain (an appellation name implies its country). Otherwise leave them empty / unknown.
- If the label is in Hebrew or another non-Latin script, give producer and wine_name in Latin
  letters as printed elsewhere on the label; if there are none, transliterate them. Keep the
  original-script text in visible_text.
- visible_text: the main text lines you can read, top to bottom.
- confidence: how sure you are about producer and wine_name together.`;
var LABEL_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["is_wine", "producer", "wine_name", "vintage", "country", "region", "wine_type", "grapes", "visible_text", "confidence"],
  properties: {
    is_wine: { type: "boolean" },
    producer: { type: "string" },
    wine_name: { type: "string" },
    vintage: { type: ["integer", "null"] },
    country: { type: "string" },
    region: { type: "string" },
    wine_type: { type: "string", enum: ["Red", "White", "Ros\xE9", "Sparkling", "Dessert", "Fortified", "Orange", "unknown"] },
    grapes: { type: "array", items: { type: "string" } },
    visible_text: { type: "array", items: { type: "string" } },
    confidence: { type: "string", enum: ["high", "medium", "low"] }
  }
};
var LANGUAGE = { en: "English", he: "Hebrew", es: "Spanish", fr: "French" };
var SUMMARY_PROMPT = (w, lang = "en") => `Write a short description of this wine for a personal tasting journal, in ${LANGUAGE[lang] ?? "English"} (keep the wine, producer and place names as they are):
${JSON.stringify(w)}

3 or 4 plain sentences, about 70 words: its style, how it is usually made (oak or not), typical
aromas and flavours, and how it ages. Describe what is typical for this producer, grape and
appellation; do not invent specific facts such as awards, scores, prices or exact ageing times.
If you do not know this particular wine, say what is typical for its region and grape instead.
No heading, no list, no preamble.`;

// src/server/claude.ts
var DEFAULT_MODEL = "claude-haiku-5-5";
var usage = { calls: 0, input: 0, output: 0 };
var client = null;
async function ask(env2, content, format) {
  const key = env2("ANTHROPIC_API_KEY");
  if (client?.key !== key) client = { key, c: new Anthropic({ apiKey: key }) };
  const effort = env2("CLAUDE_EFFORT") || "low";
  const model = env2("CLAUDE_MODEL") || DEFAULT_MODEL;
  const res = await client.c.beta.messages.create({
    model,
    max_tokens: 16e3,
    output_config: format ? { effort, format: { type: "json_schema", schema: format } } : { effort },
    // On the larger models, if a safety classifier declines, the API retries on a suitable model within
    // the same call. Haiku has no such fallback.
    ...model.includes("haiku") ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" },
    messages: [{ role: "user", content }]
  });
  usage.calls++;
  usage.input += res.usage?.input_tokens ?? 0;
  usage.output += res.usage?.output_tokens ?? 0;
  if (res.stop_reason === "refusal") throw new Error("The model declined this request.");
  const text = res.content.map((b) => b.type === "text" ? b.text : "").join("").trim();
  if (!text) throw new Error(`Empty answer (stop reason: ${res.stop_reason})`);
  return text;
}
async function handle(request, env2, headers = {}, take2) {
  const json = (body2, status = 200) => new Response(JSON.stringify(body2), { status, headers: { ...headers, "content-type": "application/json" } });
  if (!env2("ANTHROPIC_API_KEY")) return json({ error: "Claude isn't turned on for this site.", code: "not_configured" }, 503);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Bad request." }, 400);
  }
  if (take2 && (body.task === "label" || body.task === "summary") && !await take2().catch(() => false))
    return json({ error: "Today's limit for reading labels is reached. The phone reads them until tomorrow.", code: "limit" }, 429);
  try {
    if (body.task === "label" && typeof body.image === "string") {
      if (body.image.length > 6e6) return json({ error: "Image too large." }, 413);
      const text = await ask(env2, [
        { type: "image", source: { type: "base64", media_type: "image/jpeg", data: body.image } },
        { type: "text", text: LABEL_PROMPT }
      ], LABEL_SCHEMA);
      return json(JSON.parse(text));
    }
    if (body.task === "summary" && body.wine && typeof body.wine === "object") {
      const w = body.wine;
      const wine = { name: w.name, winery: w.winery, region: w.region, country: w.country, type: w.type, grapes: w.grapes, vintage: w.vintage };
      const lang = ["en", "he", "es", "fr"].includes(String(body.lang)) ? String(body.lang) : "en";
      return json({ text: await ask(env2, [{ type: "text", text: SUMMARY_PROMPT(wine, lang) }]) });
    }
    return json({ error: "Unknown task." }, 400);
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return json({ error: "Server's Claude API key is not valid." }, 502);
    if (e instanceof Anthropic.RateLimitError) return json({ error: "Too many requests, try again in a minute." }, 429);
    if (e instanceof Anthropic.APIError) return json({ error: `Claude API error ${e.status ?? ""}` }, 502);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
}

// supabase/functions/claude/index.ts
var env = (name) => Deno.env.get(name);
var CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
  "access-control-allow-methods": "POST, OPTIONS"
};
async function userId(request) {
  const auth = request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return null;
  const res = await fetch(`${env("SUPABASE_URL")}/auth/v1/user`, {
    headers: { authorization: auth, apikey: env("SUPABASE_ANON_KEY") ?? "" }
  });
  if (!res.ok) return null;
  const user = await res.json().catch(() => null);
  return typeof user?.id === "string" && user.role === "authenticated" ? user.id : null;
}
async function take(request) {
  const res = await fetch(`${env("SUPABASE_URL")}/rest/v1/rpc/ai_take`, {
    method: "POST",
    headers: { authorization: request.headers.get("authorization") ?? "", apikey: env("SUPABASE_ANON_KEY") ?? "", "content-type": "application/json" },
    body: JSON.stringify({ per_user: Number(env("AI_DAILY_PER_USER") || 30), total: Number(env("AI_DAILY_TOTAL") || 500) })
  });
  return res.ok && await res.json().catch(() => false) === true;
}
Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: CORS });
  if (!await userId(request)) {
    return new Response(JSON.stringify({ error: "Sign in to read labels." }), {
      status: 401,
      headers: { ...CORS, "content-type": "application/json" }
    });
  }
  return handle(request, env, CORS, () => take(request));
});
