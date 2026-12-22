// "The collection is mine": everything to one JSON file (photos included), and back.
import { db } from "./db";
import type { Photo } from "./types";

const FORMAT = "wine-memory-export"; // kept, so older exports still import

async function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });
}

export async function exportAll(): Promise<Blob> {
  const [wines, vintages, tastings, photos] = await Promise.all([
    db.wines.toArray(), db.vintages.toArray(), db.tastings.toArray(), db.photos.toArray(),
  ]);
  const photoData = await Promise.all(photos.map(async (p) => ({ id: p.id, createdAt: p.createdAt, dataUrl: await blobToDataUrl(p.blob) })));
  const data = { format: FORMAT, version: 1, exportedAt: new Date().toISOString(), wines, vintages, tastings, photos: photoData };
  return new Blob([JSON.stringify(data, null, 1)], { type: "application/json" });
}

/** Merge an export into this device. Records with the same id are replaced. */
export async function importAll(file: Blob): Promise<{ wines: number; tastings: number }> {
  const data = JSON.parse(await file.text());
  if (data?.format !== FORMAT) throw new Error("This is not a Vendange export file.");
  const photos: Photo[] = await Promise.all(
    (data.photos ?? []).map(async (p: { id: string; createdAt: string; dataUrl: string }) => ({
      id: p.id, createdAt: p.createdAt, blob: await (await fetch(p.dataUrl)).blob(),
    })),
  );
  await db.transaction("rw", [db.wines, db.vintages, db.tastings, db.photos], async () => {
    await db.wines.bulkPut(data.wines ?? []);
    await db.vintages.bulkPut(data.vintages ?? []);
    await db.tastings.bulkPut(data.tastings ?? []);
    await db.photos.bulkPut(photos);
  });
  return { wines: (data.wines ?? []).length, tastings: (data.tastings ?? []).length };
}

export function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
