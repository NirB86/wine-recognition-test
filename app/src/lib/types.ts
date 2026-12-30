// Shared domain types.
import { tk } from "./i18n";

/** What the vision model reads from a label (see api/claude.ts). */
export interface LabelReading {
  /** Claude's answer: is this a wine label at all? (Absent from the phone's reader.) */
  is_wine?: boolean;
  producer: string;
  wine_name: string;
  vintage: number | null;
  country: string;
  region: string;
  wine_type: "Red" | "White" | "Rosé" | "Sparkling" | "Dessert" | "Fortified" | "Orange" | "unknown";
  grapes: string[];
  visible_text: string[];
  confidence: "high" | "medium" | "low";
  /** Read on the phone without Claude (src/lib/ocr.ts): wine_name holds all the words read. */
  onDevice?: boolean;
  /** On-device reading: every word with the reader's confidence (0-100), for the search's noise filter. */
  readerWords?: [string, number][];
  /** On-device reading: the English reader found nothing, these are Hebrew words only. */
  hebrewOnly?: boolean;
  hebrewSeen?: boolean; // Hebrew letters read on the label, though no known name: likely an Israeli wine
}

export const WINE_COLOURS = [tk("Red"), tk("White"), tk("Rosé"), tk("Orange"), tk("Sparkling"), tk("Dessert"), tk("Fortified")] as const;
export type WineColour = (typeof WINE_COLOURS)[number];

/** A wine in the personal collection: a snapshot of the X-Wines entry, or a private wine. */
export interface StoredWine {
  key: string;
  source: "xwines" | "private";
  xid?: number;
  origin?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8; // as WineEntry.origin
  name: string;
  winery: string;
  country: string;
  region: string;
  type: string;
  grapes: string[];
  abv?: number | null;
  labelPhotoId?: string;
  barcodes?: string[]; // barcodes you taught: scanning one finds this wine (lib/barcode.ts)
  summary?: { text: string; at: string; lang?: string };
  /** A private wine its owner chose not to share with everyone (the box on the add form). */
  unshared?: boolean;
  createdAt: string;
}

/** One vintage of a wine. year 0 = non-vintage. */
export interface Vintage {
  id: string; // `${wineKey}|${year}`
  wineKey: string;
  year: number;
  want: boolean;
  labelPhotoId?: string;
  /** Bottles of this vintage you own (the stock list). Opening one for a tasting takes one off. */
  bottles?: number;
  /** Price paid (stock) or seen (want to try), per bottle, in your own currency. */
  price?: number;
  /** Where it was bought, or where you saw it. */
  shop?: string;
  /** Where the bottles are kept at home ("Wine fridge", "Top shelf", "Mom's place"). */
  place?: string;
  /** Best drunk between these years. */
  drinkFrom?: number;
  drinkTo?: number;
  /** Want to try: who recommended it. */
  recommendedBy?: string;
  updatedAt: string;
}

export interface Palate {
  sweetness: number;
  acidity: number;
  tannin: number;
  body: number;
  alcohol: number;
  mousse: number; // sparkling wine: how lively the bubbles are
}

export interface Tasting {
  id: string;
  wineKey: string;
  year: number;
  date: string; // YYYY-MM-DD
  rating: number; // 0.5 - 5 in halves
  appearance?: "Pale" | "Medium" | "Deep";
  colour?: string; // WSET colour word: Lemon, Ruby, Salmon…
  aromas: string[];
  aromaOther?: string;
  intensity?: "Light" | "Medium" | "Pronounced";
  palate: Partial<Palate>;
  finish?: "Short" | "Medium" | "Long";
  place?: string;
  people?: string;
  food?: string;
  occasion?: string;
  notes?: string;
  /** The quick tasting's closed questions (src/lib/suggest.ts). */
  feel?: "light" | "smooth" | "rich" | "harsh";
  meal?: "meat" | "poultry" | "fish" | "veg" | "salad" | "cheese" | "spicy" | "dessert" | "none";
  match?: "perfect" | "good" | "fine" | "clash";
  temp?: "cold" | "right" | "warm" | "hot";
  /** Expert: what came through most. */
  through?: "fresh" | "ripe" | "earthy" | "oak";
  photoIds: string[];
  complete: boolean; // false = "save now, finish later"
  createdAt: string;
  updatedAt: string;
}

export interface Photo {
  id: string;
  blob: Blob;
  createdAt: string;
}

export const vintageLabel = (year: number) => (year ? String(year) : "NV");

/** WSET quality words for the stars (Systematic Approach to Tasting, quality conclusion). */
export const RATING_WORDS = ["", tk("Poor"), tk("Acceptable"), tk("Good"), tk("Very good"), tk("Outstanding")] as const;
export function ratingWord(r: number | null | undefined): string {
  if (!r) return "";
  return RATING_WORDS[Math.min(5, Math.max(1, Math.floor(r)))];
}
