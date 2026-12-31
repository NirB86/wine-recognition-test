import { describe, expect, it } from "vitest";
import { travelAsk } from "../src/lib/sommMemory";

describe("travelling", () => {
  it("asks only when the time zone names another country, once", () => {
    expect(travelAsk("Israel", "Israel", null)).toBeNull();
    expect(travelAsk("Israel", "France", null)).toBe("France");
    expect(travelAsk("Israel", "France", "France")).toBeNull(); // said "no, still in Israel"
    expect(travelAsk("Israel", "Italy", "France")).toBe("Italy"); // a new trip asks again
    expect(travelAsk(null, "France", null)).toBeNull(); // never asked yet: the first question does it
    expect(travelAsk("Israel", null, null)).toBeNull(); // a time zone we don't know
  });
});
