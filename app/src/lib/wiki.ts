// Stories about regions and wineries from Wikipedia, cached on the device. The article is found on
// English Wikipedia (the most wine articles); in Hebrew, Spanish or French the same article in that
// language is shown when Wikipedia has one, else the English one.
import { db } from "./db";
import { currentLang } from "./i18n";

export interface WikiStory {
  title: string;
  extract: string;
  url: string;
  /** The article's lead picture (a bottle, label or the estate), when it has one. */
  image?: string;
}

const API = "https://en.wikipedia.org";

async function searchTitle(q: string): Promise<string | null> {
  const u = `${API}/w/api.php?action=query&list=search&srlimit=3&format=json&origin=*&srsearch=${encodeURIComponent(q)}`;
  const r = await fetch(u, { signal: AbortSignal.timeout(5000) });
  if (!r.ok) return null;
  const hits: { title: string }[] = (await r.json())?.query?.search ?? [];
  return hits[0]?.title ?? null;
}

/** The same article's title on another language's Wikipedia, if there is one. */
async function otherLanguage(title: string, lang: string): Promise<string | null> {
  const u = `${API}/w/api.php?action=query&prop=langlinks&lllang=${lang}&format=json&formatversion=2&origin=*&titles=${encodeURIComponent(title)}`;
  const r = await fetch(u, { signal: AbortSignal.timeout(5000) });
  if (!r.ok) return null;
  return (await r.json())?.query?.pages?.[0]?.langlinks?.[0]?.title ?? null;
}

/** The article's summary in the app's language when Wikipedia has it, else in English. */
async function summary(title: string): Promise<WikiStory | null> {
  const lang = currentLang();
  if (lang !== "en") {
    try {
      const local = await otherLanguage(title, lang);
      const s = local ? await summaryFrom(`https://${lang}.wikipedia.org`, local) : null;
      if (s && s.extract.length > 80) return s;
    } catch { /* fall back to English */ }
  }
  return summaryFrom(API, title);
}

async function summaryFrom(api: string, title: string): Promise<WikiStory | null> {
  const r = await fetch(`${api}/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`, { signal: AbortSignal.timeout(5000) });
  if (!r.ok) return null;
  const d = await r.json();
  if (d.type === "disambiguation" || !d.extract) return null;
  const thumb: string | undefined = d.thumbnail?.source;
  return {
    title: d.title, extract: d.extract, url: d.content_urls?.desktop?.page ?? `${api}/wiki/${encodeURIComponent(title)}`,
    image: thumb, // the size Wikipedia picks: Wikimedia refuses non-standard sizes
  };
}

async function cached(key: string, load: () => Promise<WikiStory | null>): Promise<WikiStory | null> {
  const hit = await db.kv.get(key);
  if (hit) return hit.value as WikiStory | null;
  try {
    const v = await load();
    await db.kv.put({ key, value: v });
    return v;
  } catch {
    return null; // offline: try again next time
  }
}

const fold = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();

/** The wine region's article ("Bourgogne" -> "Burgundy wine"), else the country's wine article. */
export function regionStory(region: string, country: string) {
  return cached(`wiki:region:${currentLang()}:${region}|${country}`, async () => {
    const words = fold(region).split(/[^a-z\u05d0-\u05ea]+/).filter((w) => w.length >= 4);
    for (const q of [`${region} wine`, `${region} wine region ${country}`]) {
      const t = await searchTitle(q);
      // Only accept an article named after the region ("Galilee wine" must not give "Wedding at Cana").
      if (t && words.length && words.some((w) => fold(t).includes(w.slice(0, 5)))) {
        const en = await summaryFrom(API, t);
        if (en && en.extract.length > 120 && /wine|vin/i.test(en.extract)) return (await summary(t)) ?? en;
      }
    }
    const t = await searchTitle(`${country} wine`);
    if (t && /wine/i.test(t)) return summary(t);
    return null;
  });
}

/** The winery's article, only if Wikipedia has one with a matching title. */
export function wineryStory(winery: string) {
  return cached(`wiki:winery2:${currentLang()}:${winery}`, async () => {
    const base = winery.replace(/\s*\(.*\)\s*/g, "").trim();
    const t = await searchTitle(`${base} winery`);
    if (!t) return null;
    const words = base.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    if (!words.length || !words.every((w) => t.toLowerCase().includes(w))) return null;
    return summary(t);
  });
}
