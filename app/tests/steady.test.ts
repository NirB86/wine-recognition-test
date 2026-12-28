import { describe, expect, it } from "vitest";
import { coarse, focusJudge, motion, sharpness, STEADY } from "../src/lib/steady";

const W = 40, H = 40;
const stripes = (blur: number) => Array.from({ length: W * H }, (_, i) => {
  const x = i % W, p = x % 8;
  if (!blur) return p < 4 ? 30 : 220;
  return 125 + 95 * Math.sin((x / 8) * Math.PI * 2) * (1 / blur);
});

describe("steady camera", () => {
  it("crisp edges are sharper than soft ones", () => expect(sharpness(stripes(0), W, H)).toBeGreaterThan(sharpness(stripes(3), W, H) * 10));
  it("no motion between equal looks; a shift is motion", () => {
    expect(motion(stripes(0), stripes(0))).toBe(0);
    expect(motion(coarse(stripes(0), W, H), coarse(stripes(0).map((v, i) => (i % W) < W / 2 ? v : 255 - v), W, H))).toBeGreaterThan(STEADY.still);
    expect(motion(coarse(stripes(0), W, H), coarse([...stripes(0).slice(1), 0], W, H))).toBeLessThan(STEADY.still);
  });
  it("waits for focus, then says too close when it stays blurry", () => {
    const j = focusJudge();
    expect(j(500, 0).sharp).toBe(true);
    expect(j(100, 200).sharp).toBe(false);
    expect(j(100, 3000).tooClose).toBe(true);
    expect(j(480, 3100).sharp).toBe(true);
  });
});
