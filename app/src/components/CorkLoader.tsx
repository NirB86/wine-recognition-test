// The cork loader (Corkino): the cork pops out of a wine bottle while the sommelier picks, with a
// light line that changes every few seconds. Still for people who turn motion off.
import { useEffect, useState } from "react";
import { corkSvg } from "./Logo";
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
      <div className="cl-stage" aria-hidden="true">
        <span className="cl-pop">{tr("Pop!")}</span>
        <svg className="cl-bottle" width="130" height="300" viewBox="0 0 130 330">
          <path d="M45 0h40v90c0 22 37 28 37 66v160q0 10-10 10H18q-10 0-10-10V156c0-38 37-44 37-66z" fill="#0A2A21" />
          <rect x="43" y="0" width="44" height="56" rx="4" fill="#7B1E2E" />
          <path d="M24 176v128" stroke="#fff" strokeOpacity=".14" strokeWidth="7" strokeLinecap="round" />
          <rect x="20" y="196" width="90" height="82" rx="4" fill="#F6D9D1" />
          <path d="M38 220h54M46 236h38M52 252h26" stroke="#7B1E2E" strokeWidth="3" strokeLinecap="round" />
        </svg>
        <svg className="cl-cork" width="60" height="85" viewBox="0 0 120 170" dangerouslySetInnerHTML={{ __html: corkSvg("wink") }} />
      </div>
      <h2>{tr("Hold my glass…")}</h2>
      <p>{tr(LINES[n])}</p>
    </div>
  );
}
