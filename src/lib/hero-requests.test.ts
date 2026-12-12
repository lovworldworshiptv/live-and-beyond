import { describe, expect, it } from "vitest";
import { addSlideToHero, heroSlideFromRequest, type HeroRequest } from "./hero-requests";
import { defaultHero } from "./homepage-defaults";

const base: HeroRequest = { id: "1", channel_id: "c", content_kind: "movie", title: "The First Extraction", description: "d", content_slug: "the-first-extraction", image_url: "https://x/y.jpg", starts_at: null, status: "pending", admin_note: null, created_at: "" };

describe("hero requests", () => {
  it("links approved PPV requests to their event, never a free movie player", () => {
    const slide = heroSlideFromRequest({ ...base, content_kind: "ppv", ppv_event_id: "event-1" }, "Lettflix");
    expect(slide.primaryCta?.to).toBe("/ppv/event-1");
    expect(slide.contentId).toBeUndefined();
    expect(slide.ppvEventId).toBe("event-1");
  });
  it("links an approved movie to its title", () => {
    const s = heroSlideFromRequest(base, "Lettflix Movies");
    expect(s.contentId).toBe("the-first-extraction");
    expect(s.primaryCta?.label).toBe("Watch Now");
  });
  it("links a scheduled programme to its channel schedule instead of on-demand", () => {
    const slide = heroSlideFromRequest({ ...base, content_kind: "programme", content_slug: null, programme_id: "programme-1", starts_at: "2026-12-20T18:00:00Z" }, "Lettflix Movies", "lettflix-movies");
    expect(slide.contentId).toBeUndefined();
    expect(slide.programmeId).toBe("programme-1");
    expect(slide.primaryCta).toEqual({ label: "View Programme", to: "/channels/lettflix-movies", hash: "schedule" });
  });
  it("labels upcoming shows as Coming Up", () => {
    expect(heroSlideFromRequest({ ...base, content_kind: "upcoming" }, "LXP").badge).toBe("Coming Up");
  });
  it("keeps existing hero slides when approving", () => {
    const hero = { ...defaultHero, slides: [{ title: "Old" }] };
    expect(addSlideToHero(hero, { title: "New" }).slides?.map(s => s.title)).toEqual(["New", "Old"]);
  });
});
