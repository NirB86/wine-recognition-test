// Suggestions under a text field, as tappable rows (datalist is unreliable on phones).
import { useState } from "react";
import { tr } from "../lib/i18n";
import { norm } from "../lib/normalize";
import { hasHebrew, hebrewFor } from "../lib/hebrewNames";

/** The option's names to match against: as written, and in Hebrew when the user types Hebrew ("מרלו"). */
const namesOf = (o: string, hebrew: boolean) => [norm(o), ...(hebrew ? hebrewFor(o).map(norm) : [])];

/** Up to `max` options that start with, then contain, what was typed. */
export function matchOptions(typed: string, options: string[], max = 6): string[] {
  const q = norm(typed);
  if (!q) return [];
  const he = hasHebrew(typed);
  const starts: string[] = [], has: string[] = [];
  for (const o of options) {
    const ns = namesOf(o, he);
    if (ns.includes(q)) continue;
    if (ns.some((n) => n.startsWith(q) || n.split(" ").some((w) => w.startsWith(q)))) starts.push(o);
    else if (ns.some((n) => n.includes(q))) has.push(o);
    if (starts.length >= max) break;
  }
  return [...starts, ...has].slice(0, max);
}

/** The option exactly typed, in its own name or in Hebrew. */
const exactOption = (typed: string, options: string[]) =>
  options.find((o) => namesOf(o, hasHebrew(typed)).includes(norm(typed)));

/** A text field whose value is only committed when an option is picked (or the typed text matches one). */
export function SuggestField({ label, value, options, placeholder, onPick, id }: {
  label: string; value: string; options: string[]; placeholder?: string; onPick: (v: string) => void; id: string;
}) {
  const [draft, setDraft] = useState(value);
  const [open, setOpen] = useState(false);
  const shown = open ? matchOptions(draft, options) : [];
  const pick = (v: string) => {
    setDraft(v);
    setOpen(false);
    onPick(v);
  };
  return (
    <div className="stack gap-6">
      <label htmlFor={id} className="label">{label}</label>
      <div className="field" style={{ height: 50 }}>
        <input id={id} value={draft} placeholder={placeholder} autoComplete="off" autoCorrect="off" spellCheck={false}
          onChange={(e) => {
            setDraft(e.target.value);
            setOpen(true);
            const exact = exactOption(e.target.value, options);
            if (exact || !e.target.value.trim()) onPick(exact ?? "");
          }}
          onFocus={() => setOpen(true)} />
        {draft && <button className="muted" style={{ background: "none", border: 0, padding: 4 }} aria-label={tr("Clear {name}", { name: label })} onClick={() => pick("")}>✕</button>}
      </div>
      {shown.length > 0 && (
        <div className="list" role="listbox" aria-label={`${label} suggestions`}>
          {shown.map((o) => (
            <button key={o} role="option" aria-selected={false} className="list-row" onClick={() => pick(o)}>{o}{hasHebrew(draft) && hebrewFor(o)[0] ? <span className="muted"> · {hebrewFor(o)[0]}</span> : null}</button>
          ))}
        </div>
      )}
    </div>
  );
}
