// Shared domain types.

/** What the vision model reads from a label (see api/claude.ts). */
export interface LabelReading {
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
}

export const WINE_COLOURS = ["Red", "White", "Rosé", "Orange", "Sparkling", "Dessert", "Fortified"] as const;
export type WineColour = (typeof WINE_COLOURS)[number];

/** A wine in the personal collection: a snapshot of the X-Wines entry, or a private wine. */
export interface StoredWine {
  key: string;
  source: "xwines" | "private";
  xid?: number;
  name: string;
  winery: string;
  country: string;
  region: string;
  type: string;
  grapes: string[];
  abv?: number | null;
  labelPhotoId?: string;
  summary?: { text: string; at: string };
  createdAt: string;
}

/** One vintage of a wine. year 0 = non-vintage. */
export interface Vintage {
  id: string; // `${wineKey}|${year}`
  wineKey: string;
  year: number;
  want: boolean;
  labelPhotoId?: string;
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
