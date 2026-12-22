// A bottom sheet drawn in the page. Used instead of prompt() and confirm(), which phones in some
// frames (like the preview inside Claude) refuse to show.
import { useEffect, type ReactNode } from "react";
import { tr } from "../lib/i18n";

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet stack gap-14" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2 className="display" style={{ fontSize: 22 }}>{title}</h2>
          <button className="btn link" style={{ padding: 0, height: 44 }} onClick={onClose}>{tr("Close")}</button>
        </div>
        {children}
      </div>
    </div>
  );
}
