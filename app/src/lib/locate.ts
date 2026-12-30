// "Use my location": the phone's position, turned into a country and an area of it (OpenStreetMap's
// reverse lookup, the same service as the maps). Asked only when tapped; the position is not kept.
import { AREA_AT, areasIn, areaOf } from "./areas";
import { norm } from "./normalize";

export interface Located { country: string; area: string | null }
interface Address { country?: string; country_code?: string; state?: string; province?: string; region?: string; county?: string; state_district?: string; city?: string; town?: string; village?: string; municipality?: string }

/** The app's name for the country (its list's names), from the lookup's English name or code. */
export function countryFrom(a: Address, known: string[]): string | null {
  const names = [a.country, a.country_code ? new Intl.DisplayNames(["en"], { type: "region" }).of(a.country_code.toUpperCase()) : undefined]
    .filter(Boolean).map((x) => norm(x!));
  const alias: Record<string, string> = { "united states of america": "United States", usa: "United States", "united kingdom of great britain and northern ireland": "United Kingdom", czechia: "Czech Republic" };
  for (const n of names) {
    const hit = known.find((k) => norm(k) === n) ?? (alias[n] && known.find((k) => k === alias[n]));
    if (hit) return hit;
  }
  return names.length ? a.country ?? null : null;
}

/** The area of the country the address is in: by its cities, else the nearest area to where you are
 *  (when the position is known), else by its name or the wine words of its region. */
export function areaFrom(country: string, a: Address, at?: [number, number]): string | null {
  const areas = areasIn(country);
  if (!areas.length) return null;
  const parts = [a.city, a.town, a.village, a.municipality, a.county, a.state_district, a.province, a.state, a.region].filter(Boolean).map((x) => norm(x!));
  const said = ` ${parts.join(" ")} `;
  for (const ar of areas) {
    const cities = ar.cities.split(",").map((c) => norm(c.trim())).filter(Boolean);
    if (cities.some((c) => parts.some((p) => p === c || p.startsWith(c + " ")) || said.includes(` ${c} `))) return ar.id;
  }
  if (at) {
    // nearest area heart, by a flat distance with longitude scaled by latitude (good enough inside a country)
    const k = Math.cos((at[0] * Math.PI) / 180);
    const d = (p: [number, number]) => (p[0] - at[0]) ** 2 + ((p[1] - at[1]) * k) ** 2;
    const near = areas.filter((x) => AREA_AT[x.id]).sort((x, y) => d(AREA_AT[x.id]) - d(AREA_AT[y.id]))[0];
    if (near) return near.id;
  }
  for (const ar of areas) {
    const name = norm(ar.name).split(/,| and /).map((w) => w.trim()).filter((w) => w.length > 3);
    if (name.some((w) => said.includes(` ${w} `) || parts.some((p) => p.includes(w)))) return ar.id;
  }
  const id = areaOf(country, parts.join(" "));
  return areas.some((x) => x.id === id) ? id : null;
}

export class LocateError extends Error {}

export async function locate(known: string[]): Promise<Located> {
  if (!("geolocation" in navigator)) throw new LocateError("unsupported");
  const pos = await new Promise<GeolocationPosition>((ok, no) =>
    navigator.geolocation.getCurrentPosition(ok, (e) => no(new LocateError(e.code === 1 ? "denied" : "unavailable")), { timeout: 12000, maximumAge: 600000 }));
  const { latitude: lat, longitude: lon } = pos.coords;
  const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&zoom=10&addressdetails=1&accept-language=en&lat=${lat.toFixed(3)}&lon=${lon.toFixed(3)}`,
    { headers: { Accept: "application/json" } }).catch(() => null);
  if (!r?.ok) throw new LocateError("offline");
  const a = ((await r.json()) as { address?: Address }).address ?? {};
  const country = countryFrom(a, known);
  if (!country) throw new LocateError("unavailable");
  return { country, area: areaFrom(country, a, [lat, lon]) };
}
