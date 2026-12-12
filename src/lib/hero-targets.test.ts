import { describe, expect, it } from "vitest";
import { heroCtaHash, isChannelHeroTarget } from "./hero-targets";

describe("hero CTA targets", () => {
  it("anchors a channel link on the live player", () => {
    expect(isChannelHeroTarget("/channels/lettflix-movies")).toBe(true);
    expect(heroCtaHash("/channels/lettflix-movies")).toBe("watch");
  });

  it("leaves on-demand titles and section pages unanchored", () => {
    expect(isChannelHeroTarget("/movies/the-first-extraction")).toBe(false);
    expect(isChannelHeroTarget("/channels")).toBe(false);
    expect(heroCtaHash("/movies/the-first-extraction")).toBeUndefined();
    expect(heroCtaHash("/channels")).toBeUndefined();
    expect(heroCtaHash("/guide")).toBeUndefined();
  });
});
