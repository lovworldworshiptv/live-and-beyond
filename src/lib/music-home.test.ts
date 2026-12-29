import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { DEFAULT_MUSIC_HOME, MUSIC_ROWS, musicHomeSections, musicPromoSlides, musicVideoSections, readMusicHome } from "./music-home";
import type { MusicCatalog, MusicSong } from "./music-catalog";
import type { Title } from "./catalog";
const song = (id: string, artistId = "protek", released = "2026-12-01") => ({ id, title: id, artistId, released, genre: "Praise", number: 1 } as MusicSong);
const catalog = (): MusicCatalog => ({ artists: [], albums: [], playlists: [], songs: [song("a"), song("b"), song("c", "wisdom", "2026-12-29")], popular: { a: 2, b: 8 } });
describe("music home shelves", () => {
  it("shows Sister Wisdom, Protek and coming soon without inventing or duplicating artists", () => {
    const c = { ...catalog(), artists: [{ id: "wisdom", slug: "sister-wisdom", is_published: true, deleted_at: null }, { id: "protek", slug: "protek", is_published: true, deleted_at: null }] } as MusicCatalog;
    expect(musicPromoSlides(c, DEFAULT_MUSIC_HOME.banner, false).map((s) => s.key)).toEqual(["wisdom", "protek", "coming-soon"]);
    expect(musicPromoSlides(c, { ...DEFAULT_MUSIC_HOME.banner, kind: "artist", id: "protek" }, false).map((s) => s.key)).toEqual(["editorial:artist:protek", "wisdom", "coming-soon"]);
    expect(musicPromoSlides({ ...c, artists: c.artists.map((a) => ({ ...a, is_published: false })) }, DEFAULT_MUSIC_HOME.banner, false).map((s) => s.key)).toEqual(["coming-soon"]);
    expect(musicPromoSlides(c, DEFAULT_MUSIC_HOME.banner, true).map((s) => s.key)).toEqual(["wisdom", "protek"]);
    expect(musicPromoSlides(c, { ...DEFAULT_MUSIC_HOME.banner, kind: "none" }, false)).toEqual([]);
  });
  it("keeps all ten defaults in the requested order and preserves saved switches without duplicate shelves", () => {
    expect(MUSIC_ROWS.map((r) => r[0])).toEqual(["downloads", "popular", "artists", "recent", "playlists", "releases", "albums", "videos", "forYou", "performances"]);
    const home = readMusicHome({ rows: [{ key: "recent", on: false }, { key: "recent", on: true }] });
    expect(home.rows).toHaveLength(10);
    expect(home.rows[0]).toEqual({ key: "recent", on: false });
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