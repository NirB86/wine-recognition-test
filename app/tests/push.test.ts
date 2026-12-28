import { describe, expect, it } from "vitest";
import { b64u, dueMessage, encrypt, makeKeys, unb64u, vapid } from "../supabase/functions/bottle-reminders/index";
import { buildReminders } from "../src/lib/push";
import { needsBackup } from "../src/components/BackupNudge";

const wines = new Map([
  ["x:1", { winery: "Cloudy Bay", name: "Sauvignon Blanc", type: "White", grapes: ["Sauvignon Blanc"] }], // drink within 3 years
  ["x:2", { winery: "Louis Jadot", name: "Bourgogne Chardonnay", type: "White", grapes: ["Chardonnay"] }], // 5 years
]);

describe("bottle reminders: what and when", () => {
  it("each bottle kept: on 10 January of the last year of its best years", () => {
    const r = buildReminders(wines, [{ wineKey: "x:1", year: 2022, bottles: 2 }, { wineKey: "x:2", year: 2022, bottles: 1 }, { wineKey: "x:2", year: 2020, bottles: 0 }]);
    expect(r).toEqual([
      { id: "x:1|2022|2025", date: "2024-01-10", body: "Cloudy Bay Sauvignon Blanc 2022" },
      { id: "x:2|2022|2027", date: "2026-01-10", body: "Louis Jadot Bourgogne Chardonnay 2022" },
    ]);
  });
  it("a window you set wins; \"Later\" moves the date and makes a new reminder", () => {
    const r = buildReminders(wines, [{ wineKey: "x:1", year: 2022, bottles: 1, drinkTo: 2030 }], { "x:1|2022": "2029-03-01" });
    expect(r[0]).toMatchObject({ date: "2029-03-01", id: "x:1|2022|2030|2029-03-01" });
  });
  it("one notification a day: what is due and not sent before", () => {
    const reminders = { title: "Time to open", many: "{n} bottles to open", items: [
      { id: "a", date: "2026-01-10", body: "Cloudy Bay Sauvignon Blanc 2022" },
      { id: "b", date: "2026-12-28", body: "Louis Jadot Bourgogne Chardonnay 2022" },
      { id: "c", date: "2027-01-10", body: "Not yet" },
    ] };
    expect(dueMessage({ reminders, sent: [] }, "2026-12-28")).toEqual({ ids: ["a", "b"], title: "Time to open", body: "2 bottles to open: Cloudy Bay Sauvignon Blanc 2022, Louis Jadot Bourgogne Chardonnay 2022" });
    expect(dueMessage({ reminders, sent: ["a"] }, "2026-12-28")?.body).toBe("Louis Jadot Bourgogne Chardonnay 2022");
    expect(dueMessage({ reminders, sent: ["a", "b"] }, "2026-12-28")).toBeNull();
  });
});

describe("web push: only the phone can read it", () => {
  it("encrypts so the phone's key and secret decrypt it (RFC 8291)", async () => {
    // The phone's side, as a browser does it.
    const phone = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair;
    const phonePub = new Uint8Array(await crypto.subtle.exportKey("raw", phone.publicKey));
    const auth = crypto.getRandomValues(new Uint8Array(16));
    const msg = JSON.stringify({ title: "Time to open", body: "Yarden Cabernet Sauvignon 2019 — יין" });
    const body = await encrypt(msg, b64u(phonePub), b64u(auth));
    const salt = body.slice(0, 16), keyLen = body[20], senderPub = body.slice(21, 21 + keyLen), data = body.slice(21 + keyLen);
    const sender = await crypto.subtle.importKey("raw", senderPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
    const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: sender }, phone.privateKey, 256));
    const hk = async (s: Uint8Array, ikm: Uint8Array, info: Uint8Array, n: number) => new Uint8Array(await crypto.subtle.deriveBits(
      { name: "HKDF", hash: "SHA-256", salt: s, info }, await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]), n * 8));
    const te = new TextEncoder();
    const info = new Uint8Array([...te.encode("WebPush: info\0"), ...phonePub, ...senderPub]);
    const ikm = await hk(auth, shared, info, 32);
    const cek = await hk(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16);
    const nonce = await hk(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
    const plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce }, await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"]), data));
    expect(plain[plain.length - 1]).toBe(2); // the last record
    expect(new TextDecoder().decode(plain.slice(0, -1))).toBe(msg);
  });
  it("signs a VAPID header the push service can check", async () => {
    const k = await makeKeys();
    const h = await vapid("https://web.push.apple.com/abc", k, Date.UTC(2026, 11, 28));
    const [, jwt, pub] = h.match(/^vapid t=([^,]+), k=(.+)$/)!;
    const [a, b, sig] = jwt.split(".");
    expect(JSON.parse(new TextDecoder().decode(unb64u(b)))).toMatchObject({ aud: "https://web.push.apple.com" });
    const key = await crypto.subtle.importKey("raw", unb64u(pub), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    expect(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, unb64u(sig), new TextEncoder().encode(`${a}.${b}`))).toBe(true);
  });
});

describe("backup nudge", () => {
  const base = { wines: 12, signedIn: false, backupAt: "", laterUntil: "", today: "2026-12-28" };
  it("ten wines or more, not signed in, no recent backup", () => {
    expect(needsBackup(base)).toBe(true);
    expect(needsBackup({ ...base, wines: 9 })).toBe(false);
    expect(needsBackup({ ...base, signedIn: true })).toBe(false);
    expect(needsBackup({ ...base, backupAt: "2026-12-01" })).toBe(false);
    expect(needsBackup({ ...base, backupAt: "2026-09-01" })).toBe(true); // two months on: again
    expect(needsBackup({ ...base, laterUntil: "2027-01-20" })).toBe(false);
  });
});
