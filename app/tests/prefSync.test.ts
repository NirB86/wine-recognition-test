import { describe, expect, it } from "vitest";
import { mergePref } from "../src/lib/sync";

const a = (value: string, at: string) => ({ value, at });

describe("currency follows the account", () => {
  it("saves a choice the account doesn't have yet", () => {
    expect(mergePref(a("ILS", "2026-12-23T10:00:00Z"), null)).toBe("push");
  });
  it("takes the account's choice when this device only guessed", () => {
    expect(mergePref(null, a("EUR", "2026-12-01T10:00:00Z"))).toBe("pull");
  });
  it("the newer choice wins", () => {
    expect(mergePref(a("ILS", "2026-12-23T10:00:00Z"), a("EUR", "2026-12-01T10:00:00Z"))).toBe("push");
    expect(mergePref(a("ILS", "2026-12-01T10:00:00Z"), a("EUR", "2026-12-23T10:00:00Z"))).toBe("pull");
  });
  it("does nothing when they agree, or neither chose", () => {
    expect(mergePref(a("USD", "2026-12-01T10:00:00Z"), a("USD", "2026-12-20T10:00:00Z"))).toBe("none");
    expect(mergePref(null, null)).toBe("none");
  });
});

// The real sync step against a stand-in account (Supabase Auth's user_metadata, merged like the server does).
describe("syncPrefs with an account", () => {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) };
  const events = new EventTarget();
  Object.assign(globalThis, { window: globalThis, dispatchEvent: events.dispatchEvent.bind(events), addEventListener: events.addEventListener.bind(events) });

  function account(meta: Record<string, unknown> = {}) {
    let user_metadata = meta;
    return {
      get meta() { return user_metadata; },
      auth: {
        getUser: async () => ({ data: { user: { id: "u", user_metadata } }, error: null }),
        updateUser: async ({ data }: { data: Record<string, unknown> }) => { user_metadata = { ...user_metadata, ...data }; return { data: {}, error: null }; },
      },
    };
  }

  it("phone A's choice reaches the account, and phone B takes it", async () => {
    const { syncPrefs } = await import("../src/lib/sync");
    const { currency, setCurrency } = await import("../src/lib/i18n");
    const acc = account({ other: "kept" });
    // Phone A: chooses ₪ and syncs.
    store.clear();
    setCurrency("ILS", "2026-12-23T10:00:00Z");
    await syncPrefs(acc as any);
    expect(acc.meta).toEqual({ other: "kept", prefs: { currency: { value: "ILS", at: "2026-12-23T10:00:00Z" } } });
    // Phone B: never chose (English guesses $); after sync it shows ₪.
    store.clear();
    expect(currency()).toBe("USD");
    let redraw = 0;
    addEventListener("cepage:prefs-from-account", () => redraw++);
    await syncPrefs(acc as any);
    expect(currency()).toBe("ILS");
    expect(redraw).toBe(1);
    // Phone B then chooses € later: it goes up and wins.
    setCurrency("EUR", "2026-12-24T10:00:00Z");
    await syncPrefs(acc as any);
    expect((acc.meta.prefs as any).currency.value).toBe("EUR");
  });
});
