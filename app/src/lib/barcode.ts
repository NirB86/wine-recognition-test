// Barcodes on the back label (EAN-13, UPC). Read with the browser's own BarcodeDetector where there is
// one (Android Chrome); elsewhere (iPhone Safari) with ZXing, loaded the first time it's needed.
// A barcode is looked up in the barcodes you taught (saved on each wine, so they sync), then in the
// wine list (Open Food Facts barcodes). An unknown one is remembered until you confirm the wine.
import { db } from "./db";
import type { WineEntry } from "./matcher";
import type { StoredWine } from "./types";

type Source = HTMLVideoElement | HTMLCanvasElement | ImageBitmap;
interface Detector { detect(src: Source): Promise<{ rawValue: string }[]> }
const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e"];

let native: Detector | null | undefined;
async function nativeDetector(): Promise<Detector | null> {
  if (native !== undefined) return native;
  const BD = (globalThis as unknown as { BarcodeDetector?: { new (o: { formats: string[] }): Detector; getSupportedFormats(): Promise<string[]> } }).BarcodeDetector;
  try {
    native = BD && (await BD.getSupportedFormats()).includes("ean_13") ? new BD({ formats: FORMATS }) : null;
  } catch {
    native = null;
  }
  return native;
}

let zx: Promise<(c: HTMLCanvasElement) => string | null> | null = null;
function zxing() {
  zx ??= import("@zxing/library").then((Z) => {
    const hints = new Map<number, unknown>([[Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E]],
      [Z.DecodeHintType.TRY_HARDER, true]]);
    const reader = new Z.MultiFormatReader();
    reader.setHints(hints);
    return (c: HTMLCanvasElement) => {
      try {
        const lum = new Z.HTMLCanvasElementLuminanceSource(c);
        return reader.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(lum))).getText();
      } catch {
        return null; // no barcode in this frame
      }
    };
  });
  return zx;
}

/** Only real product barcodes, with a correct check digit. */
export function validBarcode(code: string): boolean {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  const d = code.split("").map(Number);
  const check = d.pop()!;
  const sum = d.reverse().reduce((s, n, i) => s + n * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}
/** UPC-A and EAN-13 are the same code with or without a leading 0. */
export const sameCode = (a: string, b: string) => a.replace(/^0+/, "") === b.replace(/^0+/, "");

let frame: HTMLCanvasElement | null = null;
/** One try at a barcode in a video frame or picture. */
export async function readBarcode(src: HTMLVideoElement | HTMLCanvasElement): Promise<string | null> {
  const d = await nativeDetector();
  if (d) {
    const found = (await d.detect(src).catch(() => [])).map((b) => b.rawValue).find(validBarcode);
    return found ?? null;
  }
  // ZXing: the middle of the frame, at a size it reads quickly.
  const w = src instanceof HTMLVideoElement ? src.videoWidth : src.width, h = src instanceof HTMLVideoElement ? src.videoHeight : src.height;
  if (!w || !h) return null;
  const scale = Math.min(1, 1000 / Math.max(w, h));
  frame ??= document.createElement("canvas");
  frame.width = Math.round(w * scale);
  frame.height = Math.round(h * scale);
  frame.getContext("2d", { willReadFrequently: true })!.drawImage(src, 0, 0, frame.width, frame.height);
  const code = (await zxing())(frame);
  return code && validBarcode(code) ? code : null;
}

/** A barcode in a photo file (from the library). */
export async function barcodeInPhoto(photo: Blob): Promise<string | null> {
  const img = await createImageBitmap(photo);
  const c = document.createElement("canvas");
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return readBarcode(c);
}

/** The wine with this barcode: one you taught first, then the wine list. */
export async function findByBarcode(code: string): Promise<{ wine: StoredWine | WineEntry; taught: boolean } | null> {
  const mine = await db.wines.filter((w) => (w.barcodes ?? []).some((b) => sameCode(b, code))).first();
  if (mine) return { wine: mine, taught: true };
  const { search } = await import("./searchClient"); // loaded here: it starts the search worker
  const listed = await search.barcode(code).catch(() => null);
  return listed ? { wine: listed, taught: false } : null;
}

// A barcode no wine has yet: kept for ten minutes, while you photograph the front label and pick the wine.
const PENDING = "pendingBarcode";
export function rememberBarcode(code: string) {
  sessionStorage.setItem(PENDING, JSON.stringify({ code, at: Date.now() }));
}
export function pendingBarcode(): string | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(PENDING) ?? "null") as { code: string; at: number } | null;
    return p && Date.now() - p.at < 10 * 60_000 ? p.code : null;
  } catch {
    return null;
  }
}
/** Save the waiting barcode on the wine you chose, so next time the barcode alone finds it. */
export async function teachBarcode(wineKey: string): Promise<boolean> {
  const code = pendingBarcode();
  sessionStorage.removeItem(PENDING);
  if (!code) return false;
  const w = await db.wines.get(wineKey);
  if (!w) return false;
  if ((w.barcodes ?? []).some((b) => sameCode(b, code))) return true;
  await db.wines.update(wineKey, { barcodes: [...(w.barcodes ?? []), code] });
  return true;
}
