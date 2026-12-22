// A tasting as a picture to send (WhatsApp, Messages…): paper and ink, like the app.
import { db } from "./db";
import { serving } from "./serving";
import { ratingWord, vintageLabel, type StoredWine, type Tasting } from "./types";

import { countryName, isRtl, locale, ltr, tr } from "./i18n";
const W = 1080;
const H = 1350;

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > max && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

async function photoBitmap(id?: string): Promise<ImageBitmap | null> {
  if (!id) return null;
  const p = await db.photos.get(id);
  return p ? createImageBitmap(p.blob).catch(() => null) : null;
}

type CardWine = Pick<StoredWine, "winery" | "name" | "region" | "country" | "labelPhotoId"> & {
  type?: string; grapes?: string[]; body?: string; acidity?: string; abv?: number | null; food?: string[];
};

/** A serving tip in a few words: "Delicate or oily fish (salmon…): firm tannin…" → "Delicate or oily fish". */
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const short = (s: string) => s.split(":")[0].replace(/\s*\([^)]*\)/g, "").trim();

export async function tastingCard(w: CardWine, t: Tasting): Promise<Blob> {
  // Make sure the fonts the picture uses are loaded (a canvas won't wait for them).
  await Promise.all(["900 46px Fraunces", "600 76px Fraunces", "500 56px Caveat", "600 28px 'Instrument Sans'", "700 24px 'Instrument Sans'"]
    .map((f) => document.fonts?.load(f).catch(() => null)));
  await document.fonts?.ready;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  // Hebrew: the same layout, mirrored. Text is anchored at its start, which is the right edge in RTL.
  const rtl = isRtl();
  if (rtl) ctx.direction = "rtl";
  const fill = (s: string, x: number, y: number) => ctx.fillText(s, rtl ? W - x : x, y);
  const spaced = (s: string) => (rtl ? s : s.split("").join("\u200A")); // letter-spaced caps, with thin spaces
  const ink = "#2B2622";
  const gold = "#8C2F2B";
  ctx.fillStyle = "#F4EEE3";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 48, W - 96, H - 96);

  ctx.fillStyle = ink;
  ctx.font = "500 30px 'Instrument Sans', sans-serif";
  fill(`CÉPAGE · ${tr("TASTING NOTE")}`, 96, 130);
  ctx.fillRect(96, 150, W - 192, 3);

  // Label photo on the right, when there is one.
  const label = await photoBitmap((await db.vintages.get(`${t.wineKey}|${t.year}`))?.labelPhotoId ?? w.labelPhotoId ?? t.photoIds[0]);
  let textRight = W - 96;
  if (label) {
    const lw = 300;
    const lh = 400;
    const s = Math.max(lw / label.width, lh / label.height);
    ctx.save();
    ctx.translate(rtl ? 96 : W - 96 - lw, 200);
    ctx.rotate(rtl ? -0.02 : 0.02);
    ctx.beginPath();
    ctx.rect(0, 0, lw, lh);
    ctx.clip();
    ctx.drawImage(label, (lw - label.width * s) / 2, (lh - label.height * s) / 2, label.width * s, label.height * s);
    ctx.restore();
    textRight = W - 96 - lw - 40;
  }

  let y = 250;
  ctx.font = "600 34px 'Instrument Sans', sans-serif";
  ctx.fillStyle = "#5E5650";
  for (const l of wrap(ctx, w.winery.toUpperCase(), textRight - 96)) { fill(l, 96, y); y += 44; }
  y += 20;
  ctx.fillStyle = ink;
  ctx.font = "600 76px Fraunces, Georgia, serif";
  for (const l of wrap(ctx, w.name, textRight - 96).slice(0, 2)) { fill(l, 96, y + 50); y += 86; }
  y += 50;
  ctx.font = "500 36px 'Instrument Sans', sans-serif";
  for (const l of wrap(ctx, `${vintageLabel(t.year)} · ${[w.region, w.country && countryName(w.country)].filter(Boolean).join(", ")}`, textRight - 96).slice(0, 2)) { fill(l, 96, y); y += 46; }
  y = Math.max(y + 80, 650);

  // Stars and the WSET word.
  ctx.fillStyle = gold;
  ctx.font = "80px serif";
  const full = Math.floor(t.rating);
  fill("★".repeat(full) + (t.rating % 1 ? "½" : ""), 96, y);
  ctx.font = "600 44px 'Instrument Sans', sans-serif";
  fill(`${t.rating} · ${tr(ratingWord(t.rating))}`, 96, y + 70);
  y += 140;

  ctx.fillStyle = ink;
  const aromas = t.aromas.slice(0, 5).map((a) => tr(a));
  const note = t.notes?.trim() || aromas.join(", ").toLowerCase();
  if (note) {
    ctx.font = "500 56px Caveat, cursive";
    const lines = wrap(ctx, `“${note}”`, W - 192);
    if (lines.length > 2) lines[1] = `${lines[1].replace(/[”.,;]*$/, "")}…”`;
    for (const l of lines.slice(0, 2)) { fill(l, 96, y); y += 64; }
    y += 20;
  }
  if (t.notes?.trim() && t.aromas.length) {
    ctx.font = "500 30px 'Instrument Sans', sans-serif";
    ctx.fillStyle = "#5E5650";
    fill(aromas.join(" · ").toUpperCase().slice(0, 52), 96, Math.min(y, 925));
  }

  // How to serve: an oxblood band across the card.
  if (w.type) {
    const s = serving({ type: w.type, grapes: w.grapes ?? [], body: w.body, acidity: w.acidity, abv: w.abv, food: w.food, year: t.year, name: w.name, region: w.region });
    const top = 945, bottom = 1180;
    ctx.fillStyle = gold;
    ctx.fillRect(51, top, W - 102, bottom - top);
    const cream = "#F4EEE3";
    ctx.fillStyle = cream;
    ctx.font = "700 24px 'Instrument Sans', sans-serif";
    fill(spaced(tr("HOW TO SERVE")), 96, top + 50);
    const cols: [string, string][] = [
      [tr("SERVE AT"), ltr(s.temp.c)],
      [tr("DECANT"), s.decantCard ?? tr("No need")],
      [tr("PAIRS WITH"), s.food.slice(0, 2).map((f, i) => (i ? lowerFirst(f) : f)).join(", ")],
    ];
    const xs = [96, 380, 590];
    cols.forEach(([k, v], i) => {
      ctx.font = "600 20px 'Instrument Sans', sans-serif";
      ctx.globalAlpha = 0.8;
      fill(spaced(k), xs[i], top + 100);
      ctx.globalAlpha = 1;
      if (i < 2) {
        ctx.font = "900 46px Fraunces, Georgia, serif";
        fill(v, xs[i], top + 150);
      } else {
        ctx.font = "600 28px 'Instrument Sans', sans-serif";
        wrap(ctx, v, W - 96 - xs[i]).slice(0, 2).forEach((l, j) => fill(l, xs[i], top + 138 + j * 34));
      }
    });
    const avoid = s.avoid.slice(0, 2).map((a) => lowerFirst(short(a))).join(" · ");
    if (avoid) {
      ctx.font = "500 26px 'Instrument Sans', sans-serif";
      const line = wrap(ctx, `✕ ${tr("Avoid: {what}", { what: avoid })}`, W - 192)[0];
      fill(line, 96, bottom - 28);
    }
  }

  ctx.fillStyle = "#5E5650";
  ctx.font = "500 30px 'Instrument Sans', sans-serif";
  const when = new Date(`${t.date}T12:00`).toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" });
  fill([when, t.place, t.people && tr("with {people}", { people: t.people })].filter(Boolean).join(" · ").slice(0, 56), 96, H - 110);

  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error(tr("Couldn't draw the picture")))), "image/png"));
}


/** Share through the phone's share sheet; where that isn't possible, download the picture. */
export async function shareTasting(w: Parameters<typeof tastingCard>[0], t: Tasting): Promise<"shared" | "saved" | "cancelled"> {
  const blob = await tastingCard(w, t);
  const file = new File([blob], `${w.name.replace(/[^\w-]+/g, "-")}-${vintageLabel(t.year)}.png`, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: `${w.winery} ${w.name}` });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "cancelled";
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return "saved";
}
