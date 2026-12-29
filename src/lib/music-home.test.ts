import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { DEFAULT_MUSIC_HOME, MUSIC_ROWS, newSlide, musicHomeSections, musicPage, rowPath, musicPromoSlides, musicVideoSections, readMusicHome } from "./music-home";
import type { MusicCatalog, MusicSong } from "./music-catalog";
import type { Title } from "./catalog";
const song = (id: string, artistId = "protek", released = "2026-12-01") => ({ id, title: id, artistId, released, genre: "Praise", number: 1 } as MusicSong);
const catalog = (): MusicCatalog => ({ artists: [], albums: [], playlists: [], songs: [song("a"), song("b"), song("c", "wisdom", "2026-12-29")], popular: { a: 2, b: 8 } });
describe("music home shelves", () => {
  const published = () => ({ ...catalog(), artists: [{ id: "wisdom", slug: "sister-wisdom", is_published: true, deleted_at: null }, { id: "protek", slug: "protek", is_published: true, deleted_at: null }] }) as MusicCatalog;
  const ids = (slides: { id: string }[]) => slides.map((s) => s.id);
  it("starts with Coming soon first, then Sister Wisdom and Protek", () => {
    expect(ids(musicPromoSlides(published(), readMusicHome(null).slides, false))).toEqual(["coming-soon", "sister-wisdom", "protek"]);
    expect(ids(musicPromoSlides(published(), DEFAULT_MUSIC_HOME.slides, true))).toEqual(["sister-wisdom", "protek"]);
    expect(ids(musicPromoSlides(catalog(), DEFAULT_MUSIC_HOME.slides, false))).toEqual(["coming-soon"]);
  });
  it("shows exactly the slides an admin saved, in their order, and none when all are deleted", () => {
    const saved = [newSlide("custom", { id: "promo", title: "Concert" }), newSlide("artist", { id: "p", ref: "protek" }), newSlide("soon", { id: "s", on: false }), newSlide("album", { id: "gone", ref: "missing" }), { kind: "junk", id: "x" }];
    expect(ids(musicPromoSlides(published(), readMusicHome({ slides: saved }).slides, false))).toEqual(["promo", "p"]);
    expect(readMusicHome({ slides: [] }).slides).toEqual([]);
  });
  it("offers no file downloads, keeps the nine defaults in the requested order and preserves saved switches without duplicate shelves", () => {
    expect(MUSIC_ROWS.map((r) => r[0])).toEqual(["popular", "artists", "recent", "playlists", "releases", "albums", "videos", "forYou", "performances"]);
    const home = readMusicHome({ rows: [{ key: "downloads", on: true }, { key: "recent", on: false }, { key: "recent", on: true }] });
    expect(home.rows).toHaveLength(9);
    expect(home.rows[0]).toEqual({ key: "recent", on: false });
  });
  it("every row's See all leads to a page that exists", () => {
    for (const [key] of MUSIC_ROWS) {
      const path = rowPath(key);
      if (key === "releases") expect(path).toBe("/music/new");
      else expect(musicPage(path.replace("/music/browse/", ""))?.key).toBe(key);
    }
    for (const gone of ["nothing", "free-downloads"]) expect(musicPage(gone)).toBeUndefined();
  });
  it("a row's own page lists everything the row shortens", () => {
    const many = { ...catalog(), songs: Array.from({ length: 25 }, (_, i) => song(`s${i}`)), popular: Object.fromEntries(Array.from({ length: 25 }, (_, i) => [`s${i}`, i + 1])) };
    expect(musicHomeSections(many, [], "2026-12-29").popular).toHaveLength(10);
    expect(musicHomeSections(many, [], "2026-12-29", "", true).popular).toHaveLength(25);
  });
  it("trending uses positive real plays even with a small catalogue", () => {
    expect(musicHomeSections(catalog(), [], "2026-12-29").popular.map((s) => s.id)).toEqual(["b", "a"]);
    expect(musicHomeSections({ ...catalog(), popular: {} }, [], "2026-12-29").popular).toEqual([]);
  });
  it("history uses actual known IDs in playback order; new releases include singles", () => {
    const home = musicHomeSections(catalog(), ["c", "missing", "a"], "2026-12-29");
    expect(home.recent.map((s) => s.id)).toEqual(["c", "a"]);
    expect(home.releases[0]?.id).toBe("c");
  });
  it("daily picks are stable for the day and prefer unheard songs", () => {
    const home = musicHomeSections(catalog(), ["a"], "2026-12-29", "listener");
    expect(home.daily.map((s) => s.id).sort()).toEqual(["b", "c"]);
    expect(musicHomeSections(catalog(), ["a"], "2026-12-29", "listener").daily).toEqual(home.daily);
  });
  it("live performances require an explicit classification and do not repeat as music videos", () => {
    const titles = [{ id: "clip", kind: "Music", category: "Gospel" }, { id: "live", kind: "Music", category: "Live Performance" }, { id: "concert", kind: "Concert", category: "Gospel" }, { id: "film", kind: "Film", category: "Concert" }] as Title[];
    const home = musicVideoSections(titles);
    expect(home.videos.map((t) => t.id)).toEqual(["clip"]);
    expect(home.performances.map((t) => t.id)).toEqual(["live", "concert"]);
  });
});
describe("loading the music home module on the worker runtime", () => {
  it("never needs a random value while the module is being read", async () => {
    const original = globalThis.crypto.randomUUID;
    vi.resetModules();
    globalThis.crypto.randomUUID = (() => { throw new Error("random values are not allowed in global scope"); }) as typeof crypto.randomUUID;
    try {
      const mod = await import("./music-home");
      expect(mod.DEFAULT_MUSIC_HOME.slides.map((s) => s.id)).toEqual(["coming-soon", "sister-wisdom", "protek"]);
      expect(mod.readMusicHome(null).slides.map((s) => s.id)).toEqual(["coming-soon", "sister-wisdom", "protek"]);
    } finally {
      globalThis.crypto.randomUUID = original;
      vi.resetModules();
    }
  });
  it("still gives a slide the admin adds a fresh address of its own", () => {
    expect(newSlide("custom").id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(newSlide("artist", { id: "keep-me" }).id).toBe("keep-me");
  });
});
