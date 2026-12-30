import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useViewerProfiles } from "./viewer-profiles";
import { useAuth } from "@/hooks/use-auth";

type Rows = Database["public"]["Tables"];
export type MusicArtist = Pick<Rows["music_artists"]["Row"], "id" | "name" | "slug" | "photo_url" | "banner_url" | "biography" | "social_links" | "pinned_track_id" | "is_featured" | "sort_order" | "is_published" | "deleted_at">;
export type MusicAlbum = Rows["music_albums"]["Row"];
type TrackRow = Rows["music_tracks"]["Row"];
type Credit = { artist_id: string; role: string };
export type MusicSong = {
  id: string; title: string; slug: string; albumId: string | null; album: string | null; albumSlug: string | null; artistId: string; artist: string; artistSlug: string;
  people: { id: string; name: string; slug: string; role: string }[]; cover: string | null; duration: number; genre: string | null; language: string | null; credits: string | null; copyright: string | null;
  released: string; kidsSafe: boolean; free: boolean; download: boolean; blocked: string[]; featured: boolean; disc: number; number: number;
};
export type MusicPlaylist = Rows["music_playlists"]["Row"] & { trackIds: string[] };
export type MusicCatalog = { artists: MusicArtist[]; albums: (MusicAlbum & { artistIds: string[] })[]; songs: MusicSong[]; playlists: MusicPlaylist[]; popular: Record<string, number> };
export type RawMusic = { artists: MusicArtist[]; albums: MusicAlbum[]; tracks: TrackRow[]; trackPeople: (Credit & { track_id: string })[]; albumPeople: (Credit & { album_id: string })[]; playlists: Rows["music_playlists"]["Row"][]; playlistTracks: { playlist_id: string; track_id: string }[]; popular: { track_id: string; plays: number }[] };

/** What listeners get. Admins can read drafts, so the public rule is applied again here: their view matches launch day. */
export function buildCatalog(raw: RawMusic, today: string, kids: boolean): MusicCatalog {
  const out = (date: string | null) => !date || date <= today;
  const artists = raw.artists.filter((a) => a.is_published && !a.deleted_at);
  const byId = new Map(artists.map((a) => [a.id, a]));
  const albums = raw.albums.filter((a) => a.status === "approved" && !a.deleted_at && out(a.release_date))
    .map((a) => ({ ...a, artistIds: [a.primary_artist_id, ...raw.albumPeople.filter((p) => p.album_id === a.id && p.role === "main").map((p) => p.artist_id)].filter((id) => byId.has(id)) }))
    .filter((a) => a.artistIds.length > 0);
  const albumById = new Map(albums.map((a) => [a.id, a]));
  const people = new Map<string, (Credit & { track_id: string })[]>();
  for (const p of raw.trackPeople) people.set(p.track_id, [...(people.get(p.track_id) ?? []), p]);
  const songs = raw.tracks.flatMap((t): MusicSong[] => {
    const artist = byId.get(t.primary_artist_id);
    const album = t.album_id ? albumById.get(t.album_id) : null;
    if (!artist || t.status !== "approved" || t.deleted_at || !out(t.release_date) || (t.album_id && !album) || (kids && !t.kids_safe)) return [];
    return [{
      id: t.id, title: t.title, slug: t.slug, albumId: t.album_id, album: album?.title ?? null, albumSlug: album?.slug ?? null, artistId: artist.id, artist: artist.name, artistSlug: artist.slug,
      people: (people.get(t.id) ?? []).flatMap((p) => { const a = byId.get(p.artist_id); return a ? [{ id: a.id, name: a.name, slug: a.slug, role: p.role }] : []; }),
      cover: t.cover_url || album?.cover_url || null, duration: t.duration_seconds, genre: t.genre, language: t.language, credits: t.credits, copyright: t.copyright_line || album?.copyright_line || null,
      released: t.release_date || album?.release_date || t.created_at.slice(0, 10), kidsSafe: t.kids_safe, free: t.access === "free", download: t.free_download === true, blocked: t.blocked_countries, featured: t.is_featured, disc: t.disc_number, number: t.track_number ?? 9999,
    }];
  });
  const songIds = new Set(songs.map((s) => s.id));
  const playable = kids ? albums.filter((a) => songs.some((s) => s.albumId === a.id)) : albums;
  return {
    artists: kids ? artists.filter((a) => songs.some((s) => s.artistId === a.id)) : artists,
    albums: playable, songs,
    playlists: raw.playlists.filter((p) => !p.deleted_at && (p.owner_user_id || p.is_published)).map((p) => ({ ...p, trackIds: raw.playlistTracks.filter((t) => t.playlist_id === p.id && songIds.has(t.track_id)).map((t) => t.track_id) })),
    popular: Object.fromEntries(raw.popular.map((p) => [p.track_id, Number(p.plays)])),
  };
}

export const albumSongs = (c: MusicCatalog, albumId: string) => c.songs.filter((s) => s.albumId === albumId).sort((a, b) => a.disc - b.disc || a.number - b.number || a.title.localeCompare(b.title));
export const artistSongs = (c: MusicCatalog, artistId: string) => c.songs.filter((s) => s.artistId === artistId).sort((a, b) => (c.popular[b.id] ?? 0) - (c.popular[a.id] ?? 0) || b.released.localeCompare(a.released) || a.number - b.number);
export const appearsOn = (c: MusicCatalog, artistId: string) => c.songs.filter((s) => s.artistId !== artistId && s.people.some((p) => p.id === artistId && (p.role === "main" || p.role === "featured")));
export const newestSongs = (c: MusicCatalog) => [...c.songs].sort((a, b) => b.released.localeCompare(a.released) || a.number - b.number);
export const songsByIds = (c: MusicCatalog, ids: string[]) => { const map = new Map(c.songs.map((s) => [s.id, s])); return ids.flatMap((id) => map.get(id) ?? []); };
export const songArtists = (s: MusicSong) => { const guests = s.people.filter((p) => p.role === "featured").map((p) => p.name); return [s.artist, ...s.people.filter((p) => p.role === "main").map((p) => p.name)].join(", ") + (guests.length ? ` ft. ${guests.join(", ")}` : ""); };
export const totalTime = (songs: MusicSong[]) => { const m = Math.round(songs.reduce((n, s) => n + s.duration, 0) / 60); return m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : `${Math.max(m, songs.length ? 1 : 0)} min`; };

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[‘’]/g, "'").toLowerCase();
const searchWords = (query: string) => plain(query).split(/\s+/).filter(Boolean);
/** Looks through everything stored for LETT Music. Every typed word must appear; names come before details such as credits and biographies. */
export function searchMusic(c: MusicCatalog, query: string) {
  const words = searchWords(query);
  if (!words.length) return { songs: [], artists: [], albums: [], playlists: [], top: null };
  const phrase = words.join(" ");
  const rank = <T,>(items: T[], name: (t: T) => string, near: (t: T) => string, details: (t: T) => (string | null | undefined)[]) => items
    .flatMap((item) => {
      const n = plain(name(item)), close = `${n} ${plain(near(item))}`;
      const score = n === phrase ? 0 : n.startsWith(phrase) ? 1 : n.includes(phrase) ? 2 : words.every((w) => close.includes(w)) ? 3
        : words.every((w) => `${close} ${plain(details(item).filter(Boolean).join(" "))}`.includes(w)) ? 4 : null;
      return score === null ? [] : [{ item, score }];
    })
    .sort((a, b) => a.score - b.score);
  const names = new Map(c.artists.map((a) => [a.id, a.name]));
  const songById = new Map(c.songs.map((s) => [s.id, s]));
  const artists = rank(c.artists, (a) => a.name, () => "", (a) => [a.biography]);
  const songs = rank(c.songs, (s) => s.title, (s) => `${songArtists(s)} ${s.album ?? ""} ${s.genre ?? ""}`, (s) => [...s.people.map((p) => p.name), s.language, s.credits, s.copyright, s.released.slice(0, 4)]);
  const albums = rank(c.albums, (a) => a.title, (a) => a.artistIds.map((id) => names.get(id) ?? "").join(" "), (a) => [a.description, a.album_type, a.copyright_line, a.release_date?.slice(0, 4)]);
  const playlists = rank(c.playlists, (p) => p.title, (p) => p.description ?? "", (p) => p.trackIds.flatMap((id) => { const s = songById.get(id); return s ? [s.title, songArtists(s)] : []; }));
  const best = [artists[0] && { score: artists[0].score, order: 0, artist: artists[0].item }, songs[0] && { score: songs[0].score, order: 1, song: songs[0].item }, albums[0] && { score: albums[0].score, order: 2, album: albums[0].item }, playlists[0] && { score: playlists[0].score, order: 3, playlist: playlists[0].item }]
    .filter((x): x is Exclude<typeof x, undefined> => !!x && x.score < 4).sort((a, b) => a.score - b.score || a.order - b.order)[0];
  return { artists: artists.map((x) => x.item), songs: songs.map((x) => x.item), albums: albums.map((x) => x.item), playlists: playlists.map((x) => x.item), top: best ?? null };
}

/** The words in order, on one line or across a line break. Typed % and _ are ordinary characters. */
export const lyricsPattern = (query: string) => `%${query.trim().replace(/[\\%_]/g, "\\$&").replace(/['‘’]/g, "_").split(/\s+/).join("%")}%`;
/** The lyric line to show under a song found by its words. */
export function lyricLine(text: string, query: string) {
  const words = searchWords(query), lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  return lines.find((l) => words.every((w) => plain(l).includes(w))) ?? lines.find((l) => plain(l).includes(words[0] ?? "")) ?? "";
}
/** Lyrics are only for signed-in listeners, so they are searched in the database, never downloaded with the catalogue. */
export function useLyricsSearch(term: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["music", "lyrics-search", user?.id ?? null, term.toLowerCase()], meta: { persist: false }, enabled: !!user && term.length > 2, staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("music_lyrics").select("track_id, plain_text").eq("status", "approved").ilike("plain_text", lyricsPattern(term)).order("track_id").limit(50);
      if (error) throw new Error(error.message);
      return data.map((d) => ({ id: d.track_id, line: lyricLine(d.plain_text ?? "", term) }));
    },
  });
}

async function all<T>(page: (from: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await page(rows.length);
    if (error) throw new Error(error.message);
    if (!data?.length) return rows;
    rows.push(...data);
  }
}
/** Every row this person may read. The TV app's server route passes its own client. */
export async function readRawMusic(db: Pick<typeof supabase, "from" | "rpc"> = supabase): Promise<RawMusic> {
  const [artists, albums, tracks, trackPeople, albumPeople, playlists, playlistTracks, popular] = await Promise.all([
    all((f) => db.from("music_artists").select("id, name, slug, photo_url, banner_url, biography, social_links, pinned_track_id, is_featured, sort_order, is_published, deleted_at").order("sort_order").order("id").range(f, f + 499)),
    all((f) => db.from("music_albums").select("*").order("release_date", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }).order("id").range(f, f + 499)),
    all((f) => db.from("music_tracks").select("*").order("id").range(f, f + 499)),
    all((f) => db.from("music_track_artists").select("track_id, artist_id, role").order("position").order("track_id").order("artist_id").order("role").range(f, f + 499)),
    all((f) => db.from("music_album_artists").select("album_id, artist_id, role").order("position").order("album_id").order("artist_id").order("role").range(f, f + 499)),
    all((f) => db.from("music_playlists").select("*").order("sort_order").order("created_at").order("id").range(f, f + 499)),
    all((f) => db.from("music_playlist_tracks").select("playlist_id, track_id").order("position").order("playlist_id").order("track_id").range(f, f + 499)),
    db.rpc("music_popular_tracks").then(({ data }) => data ?? []),
  ]);
  return { artists, albums, tracks, trackPeople, albumPeople, playlists, playlistTracks, popular };
}
const musicQuery = (userId: string | null) => queryOptions({
  queryKey: ["music", "catalog", userId], meta: { persist: false }, staleTime: 60_000, queryFn: () => readRawMusic(),
});

/** One build shared by every component on the page. */
let built: { raw: RawMusic; today: string; kids: boolean; catalog: MusicCatalog } | null = null;
function builtCatalog(raw: RawMusic, today: string, kids: boolean) {
  if (built?.raw !== raw || built.today !== today || built.kids !== kids) built = { raw, today, kids, catalog: buildCatalog(raw, today, kids) };
  return built.catalog;
}

export function useMusicCatalog(enabled = true) {
  const { user, loading } = useAuth();
  const { active } = useViewerProfiles();
  const kids = active?.kids === true;
  const query = useQuery({ ...musicQuery(user?.id ?? null), enabled: enabled && !loading });
  const catalog = query.data ? builtCatalog(query.data, new Date().toISOString().slice(0, 10), kids) : null;
  return { catalog, loading: loading || query.isLoading, failed: query.isError && !catalog, retry: () => void query.refetch(), kids };
}
