// Supabase function "bottle-reminders": sends the phone notifications that say a bottle in your cellar
// should be opened. One file with no imports, so it can be pasted into the Supabase dashboard
// (Edge Functions → Deploy a new function → Via editor). See app/README.md, "Bottle reminders".
//
// GET  → { publicKey }: the key the app subscribes with (made on the first call, then kept).
// POST → sends what is due today to every phone that asked (run once a day by
//        .github/workflows/bottle-reminders.yml). Each reminder goes once; asking again sends nothing.
//
// The app decides what to remind and when (lib/push.ts) and stores it with save_push()
// (supabase/push.sql). Web Push itself (RFC 8291 encryption, RFC 8292 VAPID) is done here with
// WebCrypto, which Deno, browsers and Node all have.

export interface Reminder { id: string; date: string; body: string }
export interface Reminders { title: string; many: string; items: Reminder[] }
export interface Sub { endpoint: string; p256dh: string; auth: string; reminders: Reminders; sent: string[] }
export interface Keys { publicKey: string; privateJwk: JsonWebKey }

type Bytes = Uint8Array<ArrayBuffer>;
const enc = new TextEncoder();
export const b64u = (b: ArrayBuffer | Uint8Array) => {
  const u = b instanceof Uint8Array ? b : new Uint8Array(b);
  let s = "";
  for (const x of u) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
export const unb64u = (s: string): Bytes => {
  const t = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(t, (c) => c.charCodeAt(0));
};
const cat = (...parts: Uint8Array[]): Bytes => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};

/** A new VAPID key pair: the public key as the app needs it, the private one to keep here. */
export async function makeKeys(): Promise<Keys> {
  const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]) as CryptoKeyPair;
  return { publicKey: b64u(await crypto.subtle.exportKey("raw", k.publicKey)), privateJwk: await crypto.subtle.exportKey("jwk", k.privateKey) };
}

/** The VAPID header (RFC 8292): a signed note saying who sends, for this push service, for 12 hours. */
export async function vapid(endpoint: string, keys: Keys, now = Date.now()): Promise<string> {
  const header = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64u(enc.encode(JSON.stringify({
    aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: "https://nirb86.github.io/wine-recognition-test/",
  })));
  const key = await crypto.subtle.importKey("jwk", keys.privateJwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(`${header}.${claims}`));
  return `vapid t=${header}.${claims}.${b64u(sig)}, k=${keys.publicKey}`;
}

async function hkdf(salt: Bytes, ikm: Bytes, info: Bytes, bytes: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, bytes * 8));
}

/** The message, encrypted for one phone (RFC 8291, aes128gcm): only that phone can read it. */
export async function encrypt(payload: string, p256dh: string, auth: string): Promise<Bytes> {
  const uaPublic = unb64u(p256dh);
  const secret = unb64u(auth);
  const local = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair;
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", local.publicKey));
  const ua = await crypto.subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: ua }, local.privateKey, 256));
  const ikm = await hkdf(secret, shared, cat(enc.encode("WebPush: info\0"), uaPublic, asPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const aes = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, cat(enc.encode(payload), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); // record size 4096
  return cat(salt, rs, new Uint8Array([asPublic.length]), asPublic, body);
}

/** What is due today for one phone, not sent before: one notification, or none. */
export function dueMessage(sub: Pick<Sub, "reminders" | "sent">, today: string): { ids: string[]; title: string; body: string } | null {
  const sent = new Set(sub.sent ?? []);
  const due = (sub.reminders?.items ?? []).filter((r) => r.date <= today && !sent.has(r.id));
  if (!due.length) return null;
  const title = sub.reminders.title || "Time to open";
  const body = due.length === 1 ? due[0].body
    : `${(sub.reminders.many || "{n} bottles to open").replace("{n}", String(due.length))}: ${due.slice(0, 2).map((d) => d.body.split(":")[0]).join(", ")}${due.length > 2 ? "…" : ""}`;
  return { ids: due.map((d) => d.id), title, body };
}

// ---- Running on Supabase ----
declare const Deno: { env: { get(name: string): string | undefined }; serve(h: (r: Request) => Promise<Response>): void } | undefined;

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, apikey, content-type, x-client-info", "access-control-allow-methods": "GET, POST, OPTIONS" };
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...CORS, "content-type": "application/json" } });

function db() {
  const url = Deno!.env.get("SUPABASE_URL")!;
  const key = Deno!.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const h = { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" };
  return (path: string, init: RequestInit = {}) => fetch(`${url}/rest/v1/${path}`, { ...init, headers: { ...h, ...(init.headers ?? {}) } });
}

/** Rows from a table, or a clear error (e.g. push.sql not run, or its grants missing). */
async function rows<T>(rest: ReturnType<typeof db>, path: string): Promise<T[]> {
  const r = await rest(path);
  const got = await r.json().catch(() => null);
  if (!r.ok || !Array.isArray(got)) throw new Error(`Can't read ${path.split("?")[0]}: ${got?.message ?? r.status}. Run supabase/push.sql again.`);
  return got as T[];
}

async function keys(rest: ReturnType<typeof db>): Promise<Keys> {
  const got = await rows<{ public_key: string; private_jwk: JsonWebKey }>(rest, "push_keys?id=eq.1&select=public_key,private_jwk");
  if (got[0]) return { publicKey: got[0].public_key, privateJwk: got[0].private_jwk };
  const k = await makeKeys();
  await rest("push_keys", { method: "POST", headers: { prefer: "resolution=ignore-duplicates" }, body: JSON.stringify({ id: 1, public_key: k.publicKey, private_jwk: k.privateJwk }) });
  // Two first calls at once: keep whichever was stored.
  const again = await rows<{ public_key: string; private_jwk: JsonWebKey }>(rest, "push_keys?id=eq.1&select=public_key,private_jwk");
  return again[0] ? { publicKey: again[0].public_key, privateJwk: again[0].private_jwk } : k;
}

async function sendAll(rest: ReturnType<typeof db>, k: Keys) {
  const today = new Date().toISOString().slice(0, 10);
  const subs = await rows<Sub>(rest, "push_subs?select=endpoint,p256dh,auth,reminders,sent");
  let sent = 0, gone = 0, failed = 0;
  for (const s of subs) {
    const m = dueMessage(s, today);
    if (!m) continue;
    const where = `push_subs?endpoint=eq.${encodeURIComponent(s.endpoint)}`;
    try {
      const res = await fetch(s.endpoint, {
        method: "POST",
        headers: { authorization: await vapid(s.endpoint, k), "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: "86400", urgency: "normal" },
        body: await encrypt(JSON.stringify({ title: m.title, body: m.body, url: "./#/" }), s.p256dh, s.auth),
      });
      if (res.status === 404 || res.status === 410) { await rest(where, { method: "DELETE" }); gone++; continue; } // the phone said no more
      if (!res.ok) { failed++; continue; }
      await rest(where, { method: "PATCH", body: JSON.stringify({ sent: [...(s.sent ?? []), ...m.ids].slice(-300) }) });
      sent++;
    } catch { failed++; }
  }
  return { phones: subs.length, sent, gone, failed };
}

if (typeof Deno !== "undefined") Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const rest = db();
  let k: Keys;
  try { k = await keys(rest); } catch (e) { return json({ error: String((e as Error).message ?? e) }, 500); }
  if (request.method === "GET") return json({ publicKey: k.publicKey });
  if (request.method === "POST") {
    try { return json(await sendAll(rest, k)); } catch (e) { return json({ error: String((e as Error).message ?? e) }, 500); }
  }
  return json({ error: "Method not allowed" }, 405);
});
