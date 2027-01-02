// Asks Claude, by the first of these that is set up:
//  1. a Vercel server (api/claude.ts), when a passcode is set in Settings;
//  2. inside Claude (the artifact preview): Claude's own "sample" capability, on the viewer's account;
//  3. the Supabase function (supabase/functions/claude), when signed in to sync.
import { getSetting } from "./db";
import { LABEL_PROMPT, LABEL_SCHEMA, SUMMARY_PROMPT } from "./prompts";
import { functionAccess } from "./sync";
import type { LabelReading } from "./types";

import { currentLang, tr } from "./i18n";
/**
 * Claude reading for this site. Off (the free setup): labels are read only on the device, and the app
 * neither calls the server nor mentions Claude. To turn it on, build with VITE_CLAUDE=on (pages.yml) and
 * set ANTHROPIC_API_KEY on the Supabase function. Your own Vercel server (passcode in Settings) works either way.
 */
export const claudeOn = import.meta.env.VITE_CLAUDE === "on";
/** Wine descriptions by Claude: a separate switch (VITE_CLAUDE_SUMMARY=on), off while Claude only reads labels. */
export const summaryOn = import.meta.env.VITE_CLAUDE_SUMMARY === "on";

export class AiError extends Error {
  /** photo: the photo reached Claude but couldn't be read (not a fault of the app or the connection). */
  constructor(message: string, readonly kind: "setup" | "auth" | "network" | "server" | "off", readonly photo = false) {
    super(message);
  }
}

/** Resolve within ms, else give up with null (a promise that never settles must not freeze a screen). */
function within<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([p, new Promise<null>((res) => setTimeout(() => res(null), ms))]);
}

// When the site says Claude is switched off (no API key), don't ask again for a while:
// scans go straight to the reader on the phone.
let offUntil = 0;
const OFF_FOR = 30 * 60_000;

async function post<T>(body: unknown): Promise<T> {
  const passcode = await getSetting<string>("passcode", "");
  const endpoint = await getSetting<string>("aiEndpoint", "");
  let url: string, headers: Record<string, string>;
  if (passcode) {
    url = endpoint || `${import.meta.env.BASE_URL}api/claude`;
    headers = { "x-app-passcode": passcode };
  } else {
    if (!claudeOn || Date.now() < offUntil) throw new AiError(tr("Claude isn't turned on for this site"), "off");
    // The sign-in library can hang on iPhones when the app comes back from the background.
    const fn = await within(functionAccess("claude").catch(() => null), 6000);
    if (!fn) throw new AiError(tr("To read labels, sign in under Settings → Account and sync."), "setup");
    url = fn.url;
    headers = { authorization: `Bearer ${fn.token}`, apikey: fn.key };
  }
  let res: Response;
  try {
    res = await fetch(url, { method: "POST", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(30_000) });
  } catch {
    throw new AiError(tr("No connection. Type the name instead."), "network");
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) throw new AiError(passcode ? tr("Wrong passcode. Check it in Settings.") : tr("Sign in again under Settings → Account and sync."), "auth");
  if (data.code === "not_configured") {
    offUntil = Date.now() + OFF_FOR;
    throw new AiError(tr("Claude isn't turned on for this site"), "off");
  }
  if (!res.ok) throw new AiError(data.error || tr("Server error {code}", { code: res.status }), "server");
  return data as T;
}

/** Shrink a photo to at most 1568 px on its long side, as JPEG. */
export async function shrinkImage(file: Blob, max = 1568): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error(tr("Could not read the photo")))), "image/jpeg", 0.88));
}

async function toBase64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}

// ---- inside Claude ----

type SampleOpts = { images?: Blob[]; modelTier?: "quick" | "default" | "complex" };
type Sample = ((input: string, o?: SampleOpts) => Promise<{ text: string }>) & {
  json: <T>(input: string, o?: SampleOpts) => Promise<T>;
  limits: () => Promise<{ images?: unknown }>;
};
let sampleP: Promise<Sample | null> | null = null;

/** Claude's sample capability, when the app runs inside Claude; null elsewhere (never waits outside it). */
function inClaude(): Promise<Sample | null> {
  const c = (window as unknown as { claude?: { use?: (n: string) => Promise<unknown> } }).claude;
  if (!c?.use) return Promise.resolve(null);
  return (sampleP ??= within(c.use("sample").then((s) => (s as Sample) ?? null, () => null), 8000));
}

/** Use Claude-in-the-viewer only when no server passcode is set. */
async function viaClaude(): Promise<Sample | null> {
  if (await getSetting<string>("passcode", "")) return null;
  return inClaude();
}

function sampleError(e: unknown): AiError {
  const code = (e as { code?: string })?.code;
  if (code === "not_granted" || code === "sampling_disabled" || code === "capability_disabled" || code === "not_declared")
    return new AiError(tr("Claude isn't allowed to read photos here. Type the name instead."), "setup");
  if (code === "rate_limited") return new AiError(tr("Claude is busy or your usage limit is reached. Try again later, or type the name."), "server");
  if (code === "image_rejected" || code === "images_unavailable") return new AiError(tr("This photo couldn't be sent to Claude. Try another, or type the name."), "server", true);
  if (code === "refused") return new AiError(tr("Claude couldn't read this photo. Type the name instead."), "server", true);
  return new AiError(tr("Couldn't reach Claude. Try again, or type the name."), "network");
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const strs = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);
const TYPES = LABEL_SCHEMA.properties.wine_type.enum as LabelReading["wine_type"][];

/** Check the shape of a reading that did not come through the server's strict schema. */
function asReading(v: unknown): LabelReading {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const year = Number(o.vintage);
  return {
    producer: str(o.producer), wine_name: str(o.wine_name),
    vintage: Number.isInteger(year) && year > 1800 && year <= new Date().getFullYear() + 1 ? year : null,
    country: str(o.country), region: str(o.region),
    wine_type: TYPES.includes(o.wine_type as LabelReading["wine_type"]) ? (o.wine_type as LabelReading["wine_type"]) : "unknown",
    grapes: strs(o.grapes), visible_text: strs(o.visible_text),
    confidence: o.confidence === "high" || o.confidence === "medium" ? o.confidence : "low",
  };
}

export async function readLabel(photo: Blob): Promise<LabelReading> {
  const sample = await viaClaude();
  if (sample) {
    const fields = Object.keys(LABEL_SCHEMA.properties).join(", ");
    try {
      const v = await sample.json<unknown>(
        `${LABEL_PROMPT}\n\nReply with only one JSON object with exactly these fields: ${fields}. ` +
          `vintage is an integer or null; grapes and visible_text are arrays of strings; wine_type is one of ${TYPES.join(", ")}; ` +
          `confidence is high, medium or low.`,
        { images: [photo] },
      );
      return asReading(v);
    } catch (e) {
      throw sampleError(e);
    }
  }
  return post<LabelReading>({ task: "label", image: await toBase64(photo) });
}

export async function wineSummary(wine: Record<string, unknown>): Promise<string> {
  const sample = await viaClaude();
  if (sample) {
    try {
      return (await sample(SUMMARY_PROMPT(wine, currentLang()))).text.trim();
    } catch (e) {
      throw sampleError(e);
    }
  }
  if (!summaryOn && !(await getSetting<string>("passcode", ""))) throw new AiError(tr("Claude isn't turned on for this site"), "off");
  return (await post<{ text: string }>({ task: "summary", wine, lang: currentLang() })).text;
}
