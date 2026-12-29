import { describe, expect, it } from "vitest";
import { heroSwipeStep, publishedChannelMeta } from "./homepage-hero";

describe("homepage hero", () => {
  it("shows the published channel count, never an invented count while loading", () => {
    expect(publishedChannelMeta(8, false)).toBe("8 published channels");
    expect(publishedChannelMeta(1, false)).toBe("1 published channel");
    expect(publishedChannelMeta(184, true)).toBe("");
    expect(publishedChannelMeta(0, false)).toBe("");
  });
  it("swipes between slides without consuming vertical scrolling or small taps", () => {
    expect(heroSwipeStep(-80, 10)).toBe(1);
    expect(heroSwipeStep(80, 10)).toBe(-1);
    expect(heroSwipeStep(80, 100)).toBe(0);
    expect(heroSwipeStep(20, 2)).toBe(0);
  });
});