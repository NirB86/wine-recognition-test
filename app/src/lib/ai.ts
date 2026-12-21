// Calls the server function in api/claude.ts. The passcode is set once in Settings.
import { getSetting } from "./db";
import type { LabelReading } from "./types";

export class AiError extends Error {
  constructor(message: string, readonly kind: "setup" | "auth" | "network" | "server") {
    super(message);
  }
}

async function post<T>(body: unknown): Promise<T> {
  const passcode = await getSetting<string>("passcode", "");
  const endpoint = await getSetting<string>("aiEndpoint", "");
  if (!passcode) throw new AiError("Label reading isn't set up yet. Add the passcode in Settings.", "setup");
  let res: Response;
  try {
    res = await fetch(endpoint || `${import.meta.env.BASE_URL}api/claude`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-app-passcode": passcode },
      body: JSON.stringify(body),
    });
  } catch {
    throw new AiError("No connection. Type the name instead.", "network");
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) throw new AiError("Wrong passcode. Check it in Settings.", "auth");
  if (!res.ok) throw new AiError(data.error || `Server error ${res.status}`, "server");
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
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not read the photo"))), "image/jpeg", 0.88));
}

async function toBase64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}

export async function readLabel(photo: Blob): Promise<LabelReading> {
  return post<LabelReading>({ task: "label", image: await toBase64(photo) });
}

export async function wineSummary(wine: Record<string, unknown>): Promise<string> {
  return (await post<{ text: string }>({ task: "summary", wine })).text;
}
