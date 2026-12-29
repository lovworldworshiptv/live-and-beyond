import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { addToQueue, advance, afterLoadError, EMPTY_QUEUE, goBack, keepAvailable, moveInQueue, pickAutoplay, playNext, skipFailed, startQueue, toggleShuffle, type QueueState } from "./music-queue";
import { buildCatalog, lyricLine, lyricsPattern, searchMusic, type MusicSong, type RawMusic } from "./music-catalog";
import { blockedIn } from "./music-access";
import { lineAt, parseLrc } from "./music-lyrics";

const song = (id: string, over: Partial<MusicSong> = {}) => ({ id, title: id, artistId: "x", people: [], genre: null, language: null, free: true, kidsSafe: false, ...over }) as MusicSong;
const abc = ["a", "b", "c"].map((id) => song(id));
const ids = (s: QueueState) => [s.current?.song.id, ...s.next.map((n) => n.song.id)];

describe("queue", () => {
  it("plays from the chosen song onwards and can go back", () => {
    const s = startQueue(EMPTY_QUEUE, abc, 1, "album");
    expect(ids(s)).toEqual(["b", "c"]);
    expect(goBack(s).current?.song.id).toBe("a");
  });
  it("puts Play next straight after the current song and Add to queue at the end", () => {
    let s = startQueue(EMPTY_QUEUE, abc, 0, "album");
    s = addToQueue(playNext(s, song("n")), song("z"));
    expect(ids(s)).toEqual(["a", "n", "b", "c", "z"]);
    expect(ids(moveInQueue(s, 3, 0))).toEqual(["a", "z", "n", "b", "c"]);
  });
  it("shuffles every other song, then restores the order", () => {
    const s = startQueue(EMPTY_QUEUE, abc, 1, "album", true, () => 0);
    expect(s.next.map((n) => n.song.id).sort()).toEqual(["a", "c"]);
    expect(toggleShuffle(s).next.map((n) => n.song.id)).toEqual(["a", "c"]);
  });
  it("repeats one only when a song ends by itself, and repeats all from the start", () => {
    const one = { ...startQueue(EMPTY_QUEUE, abc, 0, "album"), repeat: "one" as const };
    expect(advance(one, true).current?.key).toBe(one.current?.key);
    expect(advance(one, false).current?.song.id).toBe("b");
    const all = { ...startQueue(EMPTY_QUEUE, abc, 2, "album"), repeat: "all" as const };
    expect(ids(advance(all, true))).toEqual(["a", "b", "c"]);
    expect(advance({ ...all, repeat: "off" }, true).current).toBeNull();
  });
  it("drops songs that are no longer available", () => {
    const s = keepAvailable(startQueue(EMPTY_QUEUE, abc, 0, "album"), new Map([["c", song("c")]]));
    expect(s.current).toBeNull();
    expect(s.next.map((n) => n.song.id)).toEqual(["c"]);
  });
});

describe("autoplay", () => {
  const last = song("last", { genre: "Praise" });
  it("prefers the same artist, then similar songs, and avoids recent ones", () => {
    const pool = [song("other", { artistId: "y", genre: "Praise" }), song("same"), song("far", { artistId: "z" })];
    expect(pickAutoplay(last, pool, [], true)?.id).toBe("same");
    expect(pickAutoplay(last, pool, ["same"], true)?.id).toBe("other");
    expect(pickAutoplay(last, pool, ["far", "same", "other"], true)?.id).toBe("far");
  });
  it("never lands on a locked song without a plan", () => {
    expect(pickAutoplay({ ...last, free: false }, [song("locked", { free: false })], [], false)).toBeNull();
    expect(pickAutoplay(last, [song("locked", { free: false }), song("open", { artistId: "y" })], [], false)?.id).toBe("open");
  });
});

describe("songs that can't be played here", () => {
  it("skips to the next song and leaves the failed one out", () => {
    const r = skipFailed(startQueue(EMPTY_QUEUE, abc, 0, "album"), 0);
    expect([r.stop, r.failures, ids(r.queue), r.queue.history.length]).toEqual([false, 1, ["b", "c"], 0]);
  });
  it("stops at the third failure in a row", () => {
    let r = { queue: startQueue(EMPTY_QUEUE, ["a", "b", "c", "d", "e"].map((id) => song(id)), 0, "album"), failures: 0, stop: false };
    let tries = 0;
    while (!r.stop) { r = skipFailed(r.queue, r.failures); tries++; }
    expect([tries, r.queue.current?.song.id]).toEqual([3, "c"]);
  });
  it("stops when nothing else is left, even on repeat all", () => {
    expect(skipFailed(startQueue(EMPTY_QUEUE, [song("a")], 0, "album"), 0).stop).toBe(true);
    expect(skipFailed({ ...startQueue(EMPTY_QUEUE, [song("a")], 0, "album"), repeat: "all" }, 0).stop).toBe(true);
    expect(ids(skipFailed({ ...startQueue(EMPTY_QUEUE, abc, 2, "album"), repeat: "all" }, 0).queue)).toEqual(["a", "b"]);
  });
  it("retries a file that won't load once while online, then skips; offline it waits", () => {
    expect([afterLoadError(true, false), afterLoadError(true, true), afterLoadError(false, false), afterLoadError(false, true)]).toEqual(["retry", "skip", "wait", "wait"]);
  });
  it("never autoplays a blocked song, not even as the last resort", () => {
    const blocked = (s: MusicSong) => blockedIn(s.blocked, "NG");
    const here = song("here", { blocked: ["GB"], artistId: "z" }), gone = song("gone", { blocked: ["NG"] }), last = song("last", { blocked: ["NG"] });
    expect(pickAutoplay(last, [gone, here], [], true, blocked)?.id).toBe("here");
    expect(pickAutoplay(last, [gone], [], true, blocked)).toBeNull();
  });
});

describe("catalogue", () => {
  const artist = (id: string, over = {}) => ({ id, name: id, slug: id, is_published: true, deleted_at: null, ...over });
  const track = (id: string, over = {}) => ({ id, title: id, slug: id, primary_artist_id: "one", album_id: null, status: "approved", deleted_at: null, release_date: null, kids_safe: false, access: "premium", created_at: "2026-01-01", ...over });
  const raw = { artists: [artist("one"), artist("gone", { deleted_at: "x" })], albums: [], trackPeople: [], albumPeople: [], playlists: [], playlistTracks: [], popular: [],
    tracks: [track("live"), track("kids", { kids_safe: true }), track("draft", { status: "draft" }), track("future", { release_date: "2027-01-01" }), track("removed", { primary_artist_id: "gone" })] } as unknown as RawMusic;
  it("shows admins what listeners will see: no drafts, future releases or removed artists", () => {
    expect(buildCatalog(raw, "2026-12-29", false).songs.map((s) => s.id)).toEqual(["live", "kids"]);
  });
  it("gives Kids profiles only kids-safe songs", () => {
    expect(buildCatalog(raw, "2026-12-29", true).songs.map((s) => s.id)).toEqual(["kids"]);
  });
  it("finds songs by title and artist together", () => {
    expect(searchMusic(buildCatalog(raw, "2026-12-29", false), "ONE liv").songs.map((s) => s.id)).toEqual(["live"]);
  });
  it("searches everything: biographies, credits, album artists and the songs inside playlists", () => {
    const full = { ...raw, artists: [artist("one", { biography: "Raised in Lagos" }), artist("two")],
      tracks: [track("live", { credits: "Mixed by Ada" })], albums: [{ id: "al", title: "Harvest", slug: "al", primary_artist_id: "one", status: "approved", deleted_at: null, release_date: null }],
      albumPeople: [{ album_id: "al", artist_id: "two", role: "main" }], trackPeople: [{ track_id: "live", artist_id: "two", role: "producer" }],
      playlists: [{ id: "p", title: "Morning", description: null, is_published: true, deleted_at: null, owner_user_id: null }], playlistTracks: [{ playlist_id: "p", track_id: "live" }] } as unknown as RawMusic;
    const find = (q: string) => { const r = searchMusic(buildCatalog(full, "2026-12-29", false), q); return [r.artists, r.songs, r.albums, r.playlists].map((list) => list.map((x) => x.id)); };
    expect(find("lagos")).toEqual([["one"], [], [], []]);
    expect(find("ada")).toEqual([[], ["live"], [], []]);
    expect(find("two")).toEqual([["two"], ["live"], ["al"], []]);
    expect(find("live")).toEqual([[], ["live"], [], ["p"]]);
    expect(find("morning")).toEqual([[], [], [], ["p"]]);
  });
  it("matches lyrics by words in order and treats typed symbols literally", () => {
    expect(lyricsPattern(" you’re 100% good ")).toBe("%you_re%100\\%%good%");
    expect(lyricLine("First line\nYou’re so Good\nLast", "you're good")).toBe("You’re so Good");
  });
});

describe("lyrics", () => {
  it("reads LRC timings and finds the current line after any seek", () => {
    const lines = parseLrc("[ti:x]\n[00:10.50]One\n[01:02]Two")!;
    expect(lines).toEqual([{ at: 10.5, text: "One" }, { at: 62, text: "Two" }]);
    expect([5, 11, 61, 90].map((t) => lineAt(lines, t))).toEqual([-1, 0, 0, 1]);
    expect(parseLrc("just words")).toBeNull();
  });
});
