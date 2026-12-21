// Where a region is on the map. X-Wines has no coordinates, so each region is looked up once on
// OpenStreetMap (Nominatim, max 1 request per second) and cached; until then, and offline, the
// country's centre is used.
import { db } from "./db";

export type LatLng = [number, number];

export const COUNTRY_CENTRE: Record<string, LatLng> = {
  France: [46.6, 2.4], Italy: [42.8, 12.6], "United States": [38.5, -98.6], Spain: [40.2, -3.6],
  Portugal: [39.6, -8.0], Germany: [50.9, 9.9], Australia: [-34.5, 140.5], Chile: [-34.5, -71.0],
  Argentina: [-33.5, -68.5], "South Africa": [-33.8, 19.4], Austria: [47.8, 15.5], Brazil: [-29.2, -51.5],
  "New Zealand": [-41.5, 173.0], Canada: [43.2, -79.5], Switzerland: [46.6, 7.5], Greece: [39.2, 22.5],
  Romania: [45.9, 24.9], Uruguay: [-34.6, -56.0], Mexico: [32.0, -116.6], Hungary: [47.2, 19.4],
  Israel: [32.6, 35.2], Georgia: [41.9, 45.5], "Czech Republic": [49.2, 16.6], Bulgaria: [42.7, 25.3],
  Russia: [45.0, 38.9], Croatia: [45.3, 15.5], Moldova: [47.0, 28.6], Slovenia: [46.1, 14.8],
  Ukraine: [46.5, 32.5], "United Kingdom": [51.2, -0.5], Lebanon: [33.8, 35.9], Malta: [35.9, 14.4],
  Turkey: [39.0, 35.2], Japan: [35.7, 138.6], Slovakia: [48.5, 18.6], Luxembourg: [49.6, 6.3],
  Belgium: [50.5, 4.5], "North Macedonia": [41.6, 21.7], Serbia: [44.0, 20.9], Peru: [-14.1, -75.7],
  Poland: [51.9, 19.1], India: [19.9, 73.8], Morocco: [33.9, -5.5], Montenegro: [42.4, 19.3],
  Netherlands: [52.1, 5.3], Cyprus: [34.9, 32.9], Armenia: [40.1, 44.8], Bolivia: [-21.5, -64.7],
  China: [38.5, 106.0], Denmark: [56.0, 10.0], Azerbaijan: [40.4, 47.6], Belarus: [53.7, 27.9],
  Tunisia: [36.6, 10.2], "San Marino": [43.9, 12.45], Myanmar: [20.8, 97.0], Sweden: [55.7, 13.4],
  Syria: [34.8, 36.2], Liechtenstein: [47.15, 9.55], Thailand: [14.5, 101.4], Albania: [41.2, 20.0],
  Jordan: [31.9, 35.9], Colombia: [5.6, -73.5],
};

let queue = Promise.resolve();

async function nominatim(q: string): Promise<LatLng | null> {
  const run = queue.then(async () => {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`,
      { headers: { "accept-language": "en" }, signal: AbortSignal.timeout(8000) });
    await new Promise((res) => setTimeout(res, 1100)); // usage policy: at most one request per second
    if (!r.ok) throw new Error(`nominatim ${r.status}`);
    const hits: { lat: string; lon: string }[] = await r.json();
    return hits[0] ? ([+hits[0].lat, +hits[0].lon] as LatLng) : null;
  });
  queue = run.then(() => undefined, () => undefined);
  return run;
}

/** Cached position for a region; null until known. Never throws. */
export async function regionPosition(region: string, country: string): Promise<LatLng | null> {
  const key = `geo:${region}|${country}`;
  const hit = await db.kv.get(key);
  if (hit) return hit.value as LatLng | null;
  try {
    const p = (region ? await nominatim(`${region}, ${country}`) : null) ?? COUNTRY_CENTRE[country] ?? null;
    await db.kv.put({ key, value: p });
    return p;
  } catch {
    return COUNTRY_CENTRE[country] ?? null; // offline: don't cache, try again later
  }
}
