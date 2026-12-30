// Shared scan logs: a scan goes up while still "pending", then again once its outcome is known.
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { pushScans } from "../src/lib/community";
import { logOutcome, logScan, type ScanEntry } from "../src/lib/scanLog";
import { db, setSetting } from "../src/lib/db";

const sent: { id: string; data: { outcome: string } }[][] = [];
const sb = { from: () => ({ upsert: async (rows: never) => { sent.push(rows); return { error: null }; } }) } as unknown as SupabaseClient;
const scan = (id: string, at: string, outcome: ScanEntry["outcome"]): ScanEntry =>
  ({ id, at, source: "camera", reader: "phone", read: "X", vintage: null, suggestions: [], outcome });
const last = () => sent.at(-1)!.map((r) => `${r.id}:${r.data.outcome}`);

describe("shared scan log", () => {
  it("sends finished scans once after the update, then each scan again when its outcome changes", async () => {
    await db.kv.clear();
    await setSetting("scansReportedAt", "2026-12-29T12:00:00Z"); // sent before the fix, still pending there
    await logScan(scan("old", "2026-12-29T10:00:00Z", "picked"));
    await logScan(scan("older", "2026-12-28T10:00:00Z", "pending"));
    await pushScans(sb, "u");
    expect(last()).toEqual(["old:picked"]); // its outcome reaches the database

    await logScan(scan("new", "2026-12-30T10:00:00Z", "pending"));
    await pushScans(sb, "u");
    expect(last()).toEqual(["new:pending"]);

    const n = sent.length;
    await pushScans(sb, "u");
    expect(sent.length).toBe(n); // nothing changed: nothing sent

    await logOutcome("new", { outcome: "private" });
    await pushScans(sb, "u");
    expect(last()).toEqual(["new:private"]);
  });
});
