// A free-text field with suggestions from the wine list as you type (producer, region, country,
// grape). Anything can still be typed; tapping a suggestion fills it in. With `list`, the field holds
// several values separated by commas (grapes) and suggestions are for the one being typed.
import { useEffect, useState } from "react";
import { search } from "../lib/searchClient";
import { countryName, tr } from "../lib/i18n";

type Field = "winery" | "region" | "country" | "grape";

export function TypeAhead({ label, value, onChange, field, country, placeholder, list = false }: {
  label: string; value: string; onChange: (v: string) => void; field: Field; country?: string; placeholder?: string; list?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const [options, setOptions] = useState<string[]>([]);
  const [picked, setPicked] = useState(""); // just tapped: no suggestions for it until it is changed

  const parts = list ? value.split(",") : [value];
  const current = parts[parts.length - 1].trim();
  useEffect(() => {
    if (!focused || current.length < 2 || current === picked) return setOptions([]);
    let alive = true;
    const t = setTimeout(() => {
      search.complete(field, current, country).then((r) => alive && setOptions(r)).catch(() => {});
    }, 120);
    return () => { alive = false; clearTimeout(t); };
  }, [current, field, country, focused, picked]);
  const pick = (o: string) => {
    onChange(list ? [...parts.slice(0, -1).map((p) => p.trim()), o].join(", ") + ", " : o);
    setPicked(o);
    setOptions([]);
  };
  const shown = (o: string) => (field === "country" ? countryName(o) : o);
  return (
    <div className="stack gap-6">
      <label className="stack gap-6">
        <span className="label">{label}</span>
        <input className="input" value={value} placeholder={placeholder} autoComplete="off" autoCorrect="off" spellCheck={false}
          onChange={(e) => onChange(e.target.value)} onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 200) /* let a tap on a suggestion land first */} />
      </label>
      {focused && options.length > 0 && (
        <div className="list" role="listbox" aria-label={tr("{name} suggestions", { name: label })}>
          {options.map((o) => (
            <button key={o} role="option" aria-selected={false} className="list-row" style={{ minHeight: 44 }}
              onMouseDown={(e) => e.preventDefault() /* keep the keyboard open */} onClick={() => pick(o)}>{shown(o)}</button>
          ))}
        </div>
      )}
    </div>
  );
}
