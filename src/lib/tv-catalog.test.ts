import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

function catalog() {
  const window: any = { LETT_CONFIG: {} };
  runInNewContext(readFileSync("public/tv/js/api.js", "utf8"), {
    window, U: { store: { get: (_: string, fallback: unknown) => fallback }, uuid: () => "test" },
  });
  return window.Api.Catalog;
}

describe("TV viewer catalogue rules", () => {
  it("combines published channel uploads and curated links without duplicating titles", () => {
    const c = catalog();
    c.data.titles = [{ slug: "music", channelId: "channel-a" }, { slug: "linked", channelId: "channel-b" }, { slug: "other", channelId: "channel-b" }];
    expect(c.library({ id: "channel-a", videoLibrary: ["music", "linked"], podcastLibrary: [], featured: [] }).map((t: any) => t.slug)).toEqual(["music", "linked"]);
  });
  it("uses genres for musical libraries and content kinds for category mode", () => {
    const c = catalog();
    const titles = [{ rawKind: "music", category: "Gospel" }, { rawKind: "podcast", category: "Worship" }];
    expect(Array.from(c.filterOptions(titles, "genres"))).toEqual(["All", "Gospel", "Worship"]);
    expect(Array.from(c.filterOptions(titles, "categories"))).toEqual(["All", "music", "podcast"]);
    expect(c.matchesFilter(titles[0], "genres", "Gospel")).toBe(true);
    expect(c.matchesFilter(titles[1], "genres", "Gospel")).toBe(false);
  });
  it("ranks only watched movies, podcasts and series across channels", () => {
    const c = catalog();
    c.data.titles = [{ slug: "series", rawKind: "series" }, { slug: "podcast", rawKind: "podcast" }, { slug: "music", rawKind: "music" }];
    c.data.rankings = [{ slug: "podcast", plays: 20 }, { slug: "series", plays: 10 }, { slug: "music", plays: 9 }, { slug: "series", plays: 5 }];
    expect(c.featured().map((t: any) => t.slug)).toEqual(["podcast", "series"]);
  });
});

describe("TV web parity", () => {
  it("keeps visible live-channel launches and programme spotlights but excludes hidden or unrelated slides", () => {
    const c = catalog();
    const launch = { title: "Lettflix Movies is here.", primaryCta: { to: "/channels/lettflix-movies", hash: "watch" } };
    const programme = { programmeId: "programme", primaryCta: { to: "/channels/gospel", hash: "schedule" } };
    expect(Array.from(c.channelSpotlights([launch, programme, { ...launch, visible: false }, { primaryCta: { to: "/movies/film" } }]))).toEqual([launch, programme]);
  });

  it("places Lettflix Movies first, keeps other live channels ordered, and caps the row at ten", () => {
    const c = catalog();
    c.data.channels = Array.from({ length: 12 }, (_, position) => ({ slug: position === 3 ? "lettflix-movies" : `channel-${position}`, position, isLive: true, isRadio: false }));
    c.data.channels.push({ slug: "offline", position: -1, isLive: false });
    expect(c.liveChannels().map((t: any) => t.slug)).toEqual(["lettflix-movies", "channel-0", "channel-1", "channel-2", "channel-4", "channel-5", "channel-6", "channel-7", "channel-8", "channel-9"]);
  });
  it("pins In The Name Of Jesus first and follows real positive-play trending order", () => {
    const c = catalog();
    c.data.titles = [{ slug: "sister-wisdom-in-the-name-of-jesus-60b417", kind: "Music" }, { slug: "movie", kind: "Film" }, { slug: "music", kind: "Music" }, { slug: "zero", kind: "Film" }];
    c.data.trendingRankings = [{ slug: "movie", plays: 20 }, { slug: "music", plays: 10 }, { slug: "movie", plays: 5 }, { slug: "zero", plays: 0 }];
    expect(c.trending().map((t: any) => t.slug)).toEqual(["sister-wisdom-in-the-name-of-jesus-60b417", "movie", "music"]);
  });
  it("normalizes film rows into the same Featured eligibility as the website", () => {
    const c = catalog(); c.data.titles = [{ slug: "film", rawKind: "film", kind: "Film" }]; c.data.rankings = [{ slug: "film", plays: 8 }];
    expect(c.featured().map((t: any) => t.slug)).toEqual(["film"]);
  });
  it("hides disabled content kinds and refuses radio or channel playback shortcuts", async () => {
    const c = catalog(); c.data.features = { movies: false, channels: false, radio: false };
    expect(c.titleEnabled({ kind: "Film" })).toBe(false);
    expect(c.titleEnabled({ kind: "Series" })).toBe(true);
    expect(c.liveChannels()).toEqual([]);
    const window: any = { LETT_CONFIG: {} };
    runInNewContext(readFileSync("public/tv/js/api.js", "utf8"), { window, U: { store: { get: (_: string, fallback: unknown) => fallback }, uuid: () => "test" } });
    window.Api.Catalog.data.features = c.data.features;
    await expect(window.Api.Playback.resolveRadio("radio")).rejects.toThrow("temporarily unavailable");
    await expect(window.Api.Playback.resolveChannel("channel")).rejects.toThrow("temporarily unavailable");
  });
});
