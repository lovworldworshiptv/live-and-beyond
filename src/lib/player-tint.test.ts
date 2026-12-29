import { describe, expect, it } from "vitest";
import { playerTint } from "./player-tint";

const read = (v = "") => {
  const [light = NaN, chroma = NaN, hue = NaN] = (/oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/.exec(v) ?? []).slice(1).map(Number);
  return { light, chroma, hue };
};
const bar = (rgb: string) => read(playerTint(rgb)["--elevated"]);

describe("the player takes its colour from the artwork", () => {
  it("keeps the cover's hue at a dark, fixed lightness", () => {
    expect(bar("255 0 0").hue).toBeCloseTo(29.2, 0);
    expect(bar("0 0 255").hue).toBeCloseTo(264.1, 0);
    expect(bar("255 250 120").light).toBe(bar("0 0 255").light);
    expect(bar("255 250 120").light).toBeLessThan(0.4);
  });
  it("keeps the normal colours when the cover has none to give", () => {
    expect(playerTint(null)).toEqual({});
  });
});
