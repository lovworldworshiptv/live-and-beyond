import { describe, expect, it, vi } from "vitest";
import { heroCtaHash, isChannelHeroTarget, scrollToProgrammeSchedule } from "./hero-targets";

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

  it("scrolls a programme spotlight to the schedule, not the live player", () => {
    const target = { scrollIntoView: vi.fn() };
    expect(scrollToProgrammeSchedule("#schedule", target)).toBe(true);
    expect(target.scrollIntoView).toHaveBeenCalledWith({ behavior: "auto", block: "start" });
    target.scrollIntoView.mockClear();
    expect(scrollToProgrammeSchedule("#watch", target)).toBe(false);
    expect(scrollToProgrammeSchedule("#schedule", null)).toBe(false);
    expect(target.scrollIntoView).not.toHaveBeenCalled();
  });
});
