// "Extra features": price, shop and drinking window on bottles, and merging duplicate wines. Off for
// new people (fewer buttons while learning the app), on for anyone who already uses them, and a
// switch in Settings. Kept on this device; what's saved stays whatever the switch says.
import { useLiveQuery } from "dexie-react-hooks";
import { useSyncExternalStore } from "react";
import { db } from "./db";

const KEY = "extras";
const EVENT = "cepage:extras";
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

export function setExtras(on: boolean) {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* storage not allowed here */ }
  dispatchEvent(new Event(EVENT));
}

/** Not chosen yet: on if any bottle already has a price, shop or drinking window. */
export function useExtras(): boolean {
  const chosen = useSyncExternalStore((cb) => { addEventListener(EVENT, cb); return () => removeEventListener(EVENT, cb); }, read);
  const used = useLiveQuery(async () => chosen ? null : (await db.vintages.filter((v) => !!(v.price || v.shop || v.drinkFrom || v.drinkTo)).count()) > 0, [chosen]);
  return chosen ? chosen === "on" : !!used;
}
