// Every English text the app translates: the first argument of tr("…") and tk("…"), and both forms of plural(n, "…", "…").
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return f === "i18n" ? [] : files(p);
    return /\.(ts|tsx)$/.test(f) ? [p] : [];
  });
}

const str = String.raw`"((?:[^"\\\n]|\\.)*)"`;
const one = new RegExp(String.raw`\b(?:tr|tk)\(\s*` + str, "g");
const two = new RegExp(String.raw`\bplural\([^,]+,\s*` + str + String.raw`\s*,\s*` + str, "g");

export function appKeys(root = join(__dirname, "../src")): Set<string> {
  const keys = new Set<string>();
  const un = (s: string) => JSON.parse(`"${s}"`) as string;
  for (const f of files(root)) {
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(one)) keys.add(un(m[1]));
    for (const m of src.matchAll(two)) { keys.add(un(m[1])); keys.add(un(m[2])); }
  }
  return keys;
}
