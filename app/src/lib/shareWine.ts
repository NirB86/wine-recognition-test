// Sharing a wine with a friend: everything the friend needs is packed into the link itself
// (#/shared?w=…), so there is no server, no account and nothing stored anywhere. The part after
// "#" never leaves the friend's browser. Your stars and note go in only if you choose.
import { tr } from "./i18n";
import { vintageLabel, type StoredWine } from "./types";

export interface SharedWine {
  key: string;
  source: StoredWine["source"];
  name: string;
  winery: string;
  country: string;
  region: string;
  type: string;
  grapes: string[];
  abv?: number | null;
  year: number | null;
  rating?: number;
  note?: string;
  from?: string;
}

// Short field names keep the link short.
type Packed = { k: string; s?: "p"; n: string; w: string; c?: string; r?: string; t?: string; g?: string[]; a?: number; y?: number; st?: number; no?: string; f?: string };

const toB64 = (s: string) => {
  let bin = "";
  for (const b of new TextEncoder().encode(s)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const fromB64 = (s: string) => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

export const NOTE_MAX = 280;

export function packWine(x: SharedWine): string {
  const p: Packed = { k: x.key, n: x.name, w: x.winery };
  if (x.source === "private") p.s = "p";
  if (x.country) p.c = x.country;
  if (x.region) p.r = x.region;
  if (x.type) p.t = x.type;
  if (x.grapes?.length) p.g = x.grapes.slice(0, 4);
  if (x.abv) p.a = x.abv;
  if (x.year !== null) p.y = x.year;
  if (x.rating) p.st = x.rating;
  if (x.note?.trim()) p.no = x.note.trim().slice(0, NOTE_MAX);
  if (x.from?.trim()) p.f = x.from.trim().slice(0, 40);
  return toB64(JSON.stringify(p));
}

/** The wine in a shared link, or null if the link is broken (cut short when pasted, say). */
export function unpackWine(s: string | null): SharedWine | null {
  if (!s) return null;
  try {
    const p = JSON.parse(fromB64(s)) as Packed;
    if (typeof p.k !== "string" || typeof p.n !== "string" || typeof p.w !== "string") return null;
    const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
    const rating = typeof p.st === "number" && p.st >= 0.5 && p.st <= 5 ? Math.round(p.st * 2) / 2 : undefined;
    return {
      key: p.k.slice(0, 200), source: p.s === "p" ? "private" : "xwines", name: str(p.n, 200), winery: str(p.w, 200),
      country: str(p.c, 80), region: str(p.r, 120), type: str(p.t, 40),
      grapes: Array.isArray(p.g) ? p.g.filter((g) => typeof g === "string").slice(0, 4).map((g) => g.slice(0, 60)) : [],
      abv: typeof p.a === "number" ? p.a : null, year: typeof p.y === "number" && p.y >= 0 && p.y < 3000 ? p.y : null,
      rating, note: str(p.no, NOTE_MAX) || undefined, from: str(p.f, 40) || undefined,
    };
  } catch {
    return null;
  }
}

export function shareUrl(x: SharedWine): string {
  return `${location.origin}${location.pathname}#/shared?w=${packWine(x)}`;
}

/** The words that go with the link in a message. */
export function shareText(x: SharedWine): string {
  const wine = `${x.winery} ${x.name}${x.year !== null ? ` ${vintageLabel(x.year)}` : ""}`;
  return x.rating ? tr("Try this wine: {wine} ({stars}★)", { wine, stars: x.rating }) : tr("Try this wine: {wine}", { wine });
}

/** Through the phone's share sheet; else copied. "failed": show the link to copy by hand. */
export async function sendWine(x: SharedWine, how: "share" | "copy"): Promise<"shared" | "copied" | "cancelled" | "failed"> {
  const url = shareUrl(x);
  if (how === "share" && navigator.share) {
    try {
      await navigator.share({ title: `${x.winery} ${x.name}`, text: shareText(x), url });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "cancelled";
    }
  }
  try {
    await navigator.clipboard.writeText(`${shareText(x)}\n${url}`);
    return "copied";
  } catch {
    return "failed";
  }
}
