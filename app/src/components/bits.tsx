// Small shared pieces.
import { useEffect, useState } from "react";
import { db } from "../lib/db";
import { COLOUR_DOT } from "../lib/regions";

export const stars = (n: number | null | undefined) => (n == null ? "" : `★ ${num(n, 1)}`);
import { locale, num } from "../lib/i18n";

export function fmtDate(iso: string, year = true): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  return d.toLocaleDateString(locale(), { month: "short", day: "numeric", ...(year ? { year: "numeric" } : {}) });
}

export function colourDot(type: string) {
  return COLOUR_DOT[type] ?? "#8C847C";
}

/** Object URL for a stored photo. */
export function usePhotoUrl(id?: string) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!id) return setUrl(undefined);
    let u: string | undefined;
    let alive = true;
    db.photos.get(id).then((p) => {
      if (p && alive) setUrl((u = URL.createObjectURL(p.blob)));
    });
    return () => {
      alive = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [id]);
  return url;
}

export function Photo({ id, alt, style }: { id?: string; alt: string; style?: React.CSSProperties }) {
  const url = usePhotoUrl(id);
  return url ? <img src={url} alt={alt} style={{ objectFit: "contain", background: "var(--surface-2)", ...style }} /> : null; // the whole photo, never cropped
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="row gap-10 muted small" role="status">
      <div className="spinner" />
      {label}
    </div>
  );
}
