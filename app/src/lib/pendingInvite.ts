// A friend's invite opened before having an account: kept until you're signed in, then sent by itself,
// so nobody has to open the link a second time (even after confirming their email).
import { friends, onStatus } from "./sync";

const KEY = "cepage-invite";
export interface Pending { u: string; n: string }

export const keepInvite = (p: Pending) => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* not allowed */ } };
export const readInvite = (): Pending | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { return null; } };
const dropInvite = () => { try { localStorage.removeItem(KEY); } catch { /* not allowed */ } };

/** Once signed in, ask to be friends with whoever invited you. Returns how it went, for a note on screen. */
let sending = false;
export function sendInviteWhenSignedIn(done: (r: string, p: Pending) => void) {
  return onStatus(async (s) => {
    const p = readInvite();
    if (!p || sending || !(s.state === "ok" || s.state === "syncing")) return;
    sending = true;
    try {
      const r = await friends("ask_friend", { friend: p.u });
      dropInvite();
      done(String(r), p);
    } catch { /* try again on the next status change */ } finally { sending = false; }
  });
}
