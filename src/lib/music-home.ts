import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { newestSongs, songsByIds, type MusicCatalog } from "./music-catalog";
import type { Title } from "./catalog";

export const MUSIC_ROWS = [["downloads", "Available for free downloads"], ["popular", "Trending songs"], ["artists", "Featured artists"], ["recent", "Recently played"], ["playlists", "Playlists for you"], ["releases", "New releases"], ["albums", "Featured albums"], ["videos", "Music videos"], ["forYou", "Daily Discover"], ["performances", "Live performances"]] as const;
export type MusicRowKey = (typeof MUSIC_ROWS)[number][0];
/** Where each row's "See all" goes. New releases already have the New page; "songs" is only in the side menu. */
const PAGES = { downloads: "free-downloads", popular: "trending", artists: "artists", recent: "recently-played", playlists: "playlists", albums: "albums", videos: "music-videos", forYou: "daily-discover", performances: "live-performances", songs: "songs" } as const;
/** Pages that list everything drop the row's "Featured" or "for you". */
const PAGE_TITLES: Partial<Record<keyof typeof PAGES, string>> = { artists: "Artists", playlists: "Playlists", albums: "Albums", songs: "Songs" };
export const rowPath = (key: MusicRowKey) => (key === "releases" ? "/music/new" : `/music/browse/${PAGES[key]}`);
export function musicPage(slug: string) {
  const key = (Object.keys(PAGES) as (keyof typeof PAGES)[]).find((k) => PAGES[k] === slug);
  return key && { key, title: PAGE_TITLES[key] ?? MUSIC_ROWS.find(([k]) => k === key)?.[1] ?? "" };
}
export type MusicSlide = { id: string; on: boolean; kind: "soon" | "artist" | "album" | "playlist" | "custom"; ref: string; title: string; text: string; image: string | null; button: string; link: string };
export type MusicHome = { slides: MusicSlide[]; rows: { key: MusicRowKey; on: boolean }[] };
export const SLIDE_KINDS: Record<MusicSlide["kind"], string> = { soon: "Coming soon card", artist: "Meet the artist", album: "Album", playlist: "Playlist", custom: "Your own banner" };
export const newSlide = (kind: MusicSlide["kind"], values: Partial<MusicSlide> = {}): MusicSlide => ({ id: crypto.randomUUID(), on: true, kind, ref: "", title: "", text: "", image: null, button: "", link: "", ...values });
/** Shown until an admin saves their own slides. An artist is found by page address or ID. */
const DEFAULT_SLIDES = [newSlide("soon", { id: "coming-soon" }), ...["sister-wisdom", "protek"].map((ref) => newSlide("artist", { id: ref, ref, text: "Meet the artist. Discover the music." }))];
export const DEFAULT_MUSIC_HOME: MusicHome = { slides: DEFAULT_SLIDES, rows: MUSIC_ROWS.map(([key]) => ({ key, on: true })) };

export const slideArtist = <A extends { id: string; slug: string }>(artists: A[], ref: string) => artists.find((a) => a.id === ref || a.slug === ref);
/** The admin's order, without slides that are off or whose music isn't out. Coming soon retires itself at launch. */
export function musicPromoSlides(catalog: MusicCatalog, slides: MusicSlide[], live: boolean) {
  return slides.filter((s) => s.on && (s.kind === "soon" ? !live
    : s.kind === "artist" ? !!slideArtist(catalog.artists.filter((a) => a.is_published && !a.deleted_at), s.ref)
    : s.kind === "album" ? catalog.albums.some((a) => a.id === s.ref)
    : s.kind === "playlist" ? catalog.playlists.some((p) => p.id === s.ref) : !!(s.title || s.image)));
}
function readSlide(value: unknown): MusicSlide[] {
  const s = (value && typeof value === "object" ? value : {}) as Partial<MusicSlide>;
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  return s.kind && Object.hasOwn(SLIDE_KINDS, s.kind) && s.id ? [{ id: String(s.id), on: s.on !== false, kind: s.kind, ref: text(s.ref), title: text(s.title), text: text(s.text), image: text(s.image) || null, button: text(s.button), link: text(s.link) }] : [];
}

/** Saved layouts keep working when a row is added or removed later. */
export function readMusicHome(value: unknown): MusicHome {
  const saved = (value && typeof value === "object" ? value : {}) as Partial<MusicHome>;
  const known = (Array.isArray(saved.rows) ? saved.rows : []).filter((r) => MUSIC_ROWS.some(([key]) => key === r?.key)).map((r) => ({ key: r.key, on: r.on !== false })).filter((r, i, all) => all.findIndex((a) => a.key === r.key) === i);
  return { slides: Array.isArray(saved.slides) ? saved.slides.flatMap(readSlide) : DEFAULT_SLIDES, rows: [...known, ...DEFAULT_MUSIC_HOME.rows.filter((r) => !known.some((k) => k.key === r.key))] };
}
export const musicHomeQuery = queryOptions({
  queryKey: ["music", "home"], meta: { persist: false }, staleTime: 60_000,
  queryFn: async () => { const { data, error } = await supabase.from("cms_settings").select("value").eq("key", "musicHome").maybeSingle(); if (error) throw new Error(error.message); return readMusicHome(data?.value); },
});

/** Uses the visible catalogue only: real play rankings, account history and a stable daily rotation. */
export function musicHomeSections(catalog: MusicCatalog, recentIds: string[], day: string, listener = "", all = false) {
  const cut = <T>(list: T[], most: number) => (all ? list : list.slice(0, most));
  const recent = songsByIds(catalog, recentIds);
  const heard = new Set(recentIds);
  const artists = new Set(recent.map((s) => s.artistId));
  const genres = new Set(recent.flatMap((s) => s.genre ? [s.genre] : []));
  const affinity = (id: string) => { const song = catalog.songs.find((s) => s.id === id); return song ? Number(artists.has(song.artistId)) * 2 + Number(!!song.genre && genres.has(song.genre)) : 0; };
  const seed = [...`${day}:${listener}`].reduce((n, ch) => (Math.imul(n, 31) + ch.charCodeAt(0)) >>> 0, 0);
  const daily = [...catalog.songs].sort((a, b) => Number(heard.has(a.id)) - Number(heard.has(b.id)) || affinity(b.id) - affinity(a.id) || a.id.localeCompare(b.id));
  const offset = daily.length ? seed % daily.length : 0;
  const fresh = daily.filter((s) => !heard.has(s.id));
  const pool = fresh.length ? fresh : daily;
  const rotation = pool.length ? offset % pool.length : 0;
  return {
    recent: cut(recent, 10),
    popular: cut([...catalog.songs].filter((s) => (catalog.popular[s.id] ?? 0) > 0).sort((a, b) => (catalog.popular[b.id] ?? 0) - (catalog.popular[a.id] ?? 0) || a.id.localeCompare(b.id)), 10),
    artists: cut([...catalog.artists].sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || a.sort_order - b.sort_order || a.name.localeCompare(b.name)), 20),
    playlists: cut(catalog.playlists.filter((p) => all || p.trackIds.length > 0).sort((a, b) => b.trackIds.reduce((n, id) => n + affinity(id), 0) - a.trackIds.reduce((n, id) => n + affinity(id), 0) || a.sort_order - b.sort_order), 20),
    releases: cut(newestSongs(catalog), 12),
    albums: all ? [...catalog.albums].sort((a, b) => Number(b.is_featured) - Number(a.is_featured)) : catalog.albums.filter((a) => a.is_featured).slice(0, 20),
    daily: [...pool.slice(rotation), ...pool.slice(0, rotation)].slice(0, all ? 30 : 8),
  };
}

/** Live performances must be explicitly classified, never inferred from a performer's name. */
export function musicVideoSections(titles: Title[]) {
  const live = (t: Title) => t.kind === "Concert" || /^(live performance|live performances|concert)$/i.test(t.category.trim());
  return { videos: titles.filter((t) => t.kind === "Music" && !live(t)), performances: titles.filter((t) => (t.kind === "Music" || t.kind === "Concert") && live(t)) };
}
