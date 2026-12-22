// A tasting as a picture to send (WhatsApp, Messages…): paper and ink, like the app.
import { db } from "./db";
import { ratingWord, vintageLabel, type StoredWine, type Tasting } from "./types";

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

export async function tastingCard(w: Pick<StoredWine, "winery" | "name" | "region" | "country" | "labelPhotoId">, t: Tasting): Promise<Blob> {
  await document.fonts?.ready;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const ink = "#2B2622";
  const gold = "#8C2F2B";
  ctx.fillStyle = "#F4EEE3";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 48, W - 96, H - 96);

  ctx.fillStyle = ink;
  ctx.font = "500 30px 'Instrument Sans', sans-serif";
  ctx.fillText("CÉPAGE · TASTING NOTE", 96, 130);
  ctx.fillRect(96, 150, W - 192, 3);

  // Label photo on the right, when there is one.
  const label = await photoBitmap((await db.vintages.get(`${t.wineKey}|${t.year}`))?.labelPhotoId ?? w.labelPhotoId ?? t.photoIds[0]);
  let textRight = W - 96;
  if (label) {
    const lw = 300;
    const lh = 400;
    const s = Math.max(lw / label.width, lh / label.height);
    ctx.save();
    ctx.translate(W - 96 - lw, 200);
    ctx.rotate(0.02);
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
  for (const l of wrap(ctx, w.winery.toUpperCase(), textRight - 96)) { ctx.fillText(l, 96, y); y += 44; }
  y += 20;
  ctx.fillStyle = ink;
  ctx.font = "600 76px Fraunces, Georgia, serif";
  for (const l of wrap(ctx, w.name, textRight - 96).slice(0, 4)) { ctx.fillText(l, 96, y + 50); y += 86; }
  y += 50;
  ctx.font = "500 36px 'Instrument Sans', sans-serif";
  for (const l of wrap(ctx, `${vintageLabel(t.year)} · ${[w.region, w.country].filter(Boolean).join(", ")}`, textRight - 96).slice(0, 3)) { ctx.fillText(l, 96, y); y += 46; }
  y = Math.max(y + 90, 680);

  // Stars and the WSET word.
  ctx.fillStyle = gold;
  ctx.font = "80px serif";
  const full = Math.floor(t.rating);
  ctx.fillText("★".repeat(full) + (t.rating % 1 ? "½" : ""), 96, y);
  ctx.font = "600 44px 'Instrument Sans', sans-serif";
  ctx.fillText(`${t.rating} · ${ratingWord(t.rating)}`, 96, y + 70);
  y += 150;

  ctx.fillStyle = ink;
  const note = t.notes?.trim() || t.aromas.slice(0, 5).join(", ").toLowerCase();
  if (note) {
    ctx.font = "500 56px Caveat, cursive";
    for (const l of wrap(ctx, `“${note}”`, W - 192).slice(0, 4)) { ctx.fillText(l, 96, y); y += 64; }
    y += 20;
  }
  if (t.notes?.trim() && t.aromas.length) {
    ctx.font = "500 30px 'Instrument Sans', sans-serif";
    ctx.fillStyle = "#5E5650";
    ctx.fillText(t.aromas.slice(0, 5).join(" · ").toUpperCase().slice(0, 52), 96, Math.min(y, H - 190));
  }

  ctx.fillStyle = "#5E5650";
  ctx.font = "500 30px 'Instrument Sans', sans-serif";
  const when = new Date(`${t.date}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  ctx.fillText([when, t.place, t.people && `with ${t.people}`].filter(Boolean).join(" · ").slice(0, 56), 96, H - 110);

  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Couldn't draw the picture"))), "image/png"));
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
