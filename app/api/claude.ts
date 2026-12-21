// Server function (Vercel) between the app and the Claude API. The API key never reaches the phone.
//
//   POST /api/claude  { task: "label", image: "<base64 jpeg>" }  -> LabelReading
//   POST /api/claude  { task: "summary", wine: {...} }           -> { text }
//
// Environment: ANTHROPIC_API_KEY, APP_PASSCODE (sent by the app in the x-app-passcode header),
// optional CLAUDE_MODEL (default claude-opus-5-5) and CLAUDE_EFFORT (default low: answers in a shop
// should come fast; raise it if the recognition test shows misreadings).
import Anthropic from "@anthropic-ai/sdk";

const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";
const EFFORT = (process.env.CLAUDE_EFFORT || "low") as "low" | "medium" | "high";
let client: Anthropic | null = null; // created on first use, so a missing key gives a clear error

const LABEL_PROMPT = `This is a photo of a wine bottle or wine label. Read it and fill in the fields.

- producer: the winery, estate, domaine, château or brand that makes the wine, as printed.
- wine_name: the wine's own name (cuvée / line / product name), without the producer's name.
  If the label has no separate name, use what identifies the wine, e.g. the grape or appellation
  ("Merlot", "Sancerre Rosé").
- vintage: the harvest year only if it is printed and readable on this label. Never guess;
  use null when you cannot read it.
- Fill country, region (appellation), wine_type and grapes only from what the label shows or
  makes certain (an appellation name implies its country). Otherwise leave them empty / unknown.
- If the label is in Hebrew or another non-Latin script, give producer and wine_name in Latin
  letters as printed elsewhere on the label; if there are none, transliterate them. Keep the
  original-script text in visible_text.
- visible_text: the main text lines you can read, top to bottom.
- confidence: how sure you are about producer and wine_name together.`;

const LABEL_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["producer", "wine_name", "vintage", "country", "region", "wine_type", "grapes", "visible_text", "confidence"],
  properties: {
    producer: { type: "string" },
    wine_name: { type: "string" },
    vintage: { type: ["integer", "null"] },
    country: { type: "string" },
    region: { type: "string" },
    wine_type: { type: "string", enum: ["Red", "White", "Rosé", "Sparkling", "Dessert", "Fortified", "Orange", "unknown"] },
    grapes: { type: "array", items: { type: "string" } },
    visible_text: { type: "array", items: { type: "string" } },
    confidence: { type: "string", enum: ["high", "medium", "low"] },
  },
};

const SUMMARY_PROMPT = (w: Record<string, unknown>) => `Write a short description of this wine for a personal tasting journal:
${JSON.stringify(w)}

3 or 4 plain sentences, about 70 words: its style, how it is usually made (oak or not), typical
aromas and flavours, and how it ages. Describe what is typical for this producer, grape and
appellation; do not invent specific facts such as awards, scores, prices or exact ageing times.
If you do not know this particular wine, say what is typical for its region and grape instead.
No heading, no list, no preamble.`;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

async function ask(content: Anthropic.Beta.Messages.BetaContentBlockParam[], format?: object) {
  const res = await (client ??= new Anthropic()).beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    output_config: format ? { effort: EFFORT, format: { type: "json_schema", schema: format } } : { effort: EFFORT },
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

export async function POST(request: Request): Promise<Response> {
  const passcode = process.env.APP_PASSCODE;
  if (!passcode) return json({ error: "Server is missing APP_PASSCODE." }, 500);
  if (request.headers.get("x-app-passcode") !== passcode) return json({ error: "Wrong passcode." }, 401);
  if (!process.env.ANTHROPIC_API_KEY) return json({ error: "Server is missing ANTHROPIC_API_KEY." }, 500);

  let body: { task?: string; image?: string; wine?: Record<string, unknown> };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Bad request." }, 400);
  }
  try {
    if (body.task === "label" && typeof body.image === "string") {
      if (body.image.length > 6_000_000) return json({ error: "Image too large." }, 413);
      const text = await ask(
        [
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: body.image } },
          { type: "text", text: LABEL_PROMPT },
        ],
        LABEL_SCHEMA,
      );
      return json(JSON.parse(text));
    }
    if (body.task === "summary" && body.wine && typeof body.wine === "object") {
      const w = body.wine;
      const wine = { name: w.name, winery: w.winery, region: w.region, country: w.country, type: w.type, grapes: w.grapes, vintage: w.vintage };
      return json({ text: await ask([{ type: "text", text: SUMMARY_PROMPT(wine) }]) });
    }
    return json({ error: "Unknown task." }, 400);
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return json({ error: "Server's Claude API key is not valid." }, 502);
    if (e instanceof Anthropic.RateLimitError) return json({ error: "Too many requests, try again in a minute." }, 429);
    if (e instanceof Anthropic.APIError) return json({ error: `Claude API error ${e.status ?? ""}` }, 502);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
}
