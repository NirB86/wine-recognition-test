// What Claude is asked, shared by the server function (api/claude.ts) and the in-Claude preview (src/lib/ai.ts).

export const LABEL_PROMPT = `This should be a photo of a wine bottle or wine label. Read it and fill in the fields.

- is_wine: false when it is not a wine bottle or wine label (water, beer, juice, spirits, oil, food,
  anything else); then leave the other fields empty. Fortified and sparkling wines are wine.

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

export const LABEL_SCHEMA = {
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
    wine_type: { type: "string", enum: ["Red", "White", "Rosé", "Sparkling", "Dessert", "Fortified", "Orange", "unknown"] },
    grapes: { type: "array", items: { type: "string" } },
    visible_text: { type: "array", items: { type: "string" } },
    confidence: { type: "string", enum: ["high", "medium", "low"] },
  },
};

const LANGUAGE: Record<string, string> = { en: "English", he: "Hebrew", es: "Spanish", fr: "French" };

export const SUMMARY_PROMPT = (w: Record<string, unknown>, lang = "en") => `Write a short description of this wine for a personal tasting journal, in ${LANGUAGE[lang] ?? "English"} (keep the wine, producer and place names as they are):
${JSON.stringify(w)}

3 or 4 plain sentences, about 70 words: its style, how it is usually made (oak or not), typical
aromas and flavours, and how it ages. Describe what is typical for this producer, grape and
appellation; do not invent specific facts such as awards, scores, prices or exact ageing times.
If you do not know this particular wine, say what is typical for its region and grape instead.
No heading, no list, no preamble.`;
