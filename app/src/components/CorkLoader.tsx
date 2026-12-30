// The cork loader (Corkino): a corkscrew opens the bottle, as on the start screen, while the sommelier picks, with a
// light line that changes every few seconds. Still for people who turn motion off.
import { useEffect, useState } from "react";
import { CORK_SCENE } from "./corkScene";
import { tk, tr } from "../lib/i18n";

const LINES = [
  tk("Asking the grapes what they think."),
  tk("Sniffing corks so you don't have to."),
  tk("Swirling. Sniffing. Judging a little."),
  tk("Ignoring the wine with the cute dog label."),
];

export function CorkLoader() {
  const [n, setN] = useState(() => Math.floor(Math.random() * LINES.length));
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setN((x) => (x + 1) % LINES.length), 2600);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="cork-loader" role="status" aria-live="polite">
      <div className="cl-scene" aria-hidden="true" dangerouslySetInnerHTML={{ __html: CORK_SCENE }} />
      <h2>{tr("Hold my glass…")}</h2>
      <p>{tr(LINES[n])}</p>
    </div>
  );
}
