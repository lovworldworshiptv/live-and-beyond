import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { newestSongs, songsByIds, type MusicCatalog } from "./music-catalog";
import type { Title } from "./catalog";

export const MUSIC_ROWS = [["downloads", "Available for free downloads"], ["popular", "Trending songs"], ["artists", "Featured artists"], ["recent", "Recently played"], ["playlists", "Playlists for you"], ["releases", "New releases"], ["albums", "Featured albums"], ["videos", "Music videos"], ["forYou", "Daily Discover"], ["performances", "Live performances"]] as const;
export type MusicRowKey = (typeof MUSIC_ROWS)[number][0];
export type MusicHome = { banner: { kind: "auto" | "none" | "album" | "artist" | "playlist"; id: string; title: string; text: string; image: string | null }; rows: { key: MusicRowKey; on: boolean }[] };
export const DEFAULT_MUSIC_HOME: MusicHome = { banner: { kind: "auto", id: "", title: "", text: "", image: null }, rows: MUSIC_ROWS.map(([key]) => ({ key, on: true })) };

/** Editorial cards only use artists present in the published listener catalogue. */
export function musicPromoSlides(catalog: MusicCatalog, banner: MusicHome["banner"], live: boolean) {
  if (banner.kind === "none") return [];
  const slides: { key: string; banner: MusicHome["banner"]; promo: boolean }[] = [];
  if (banner.kind !== "auto") slides.push({ key: `editorial:${banner.kind}:${banner.id}`, banner, promo: false });
  for (const slug of ["sister-wisdom", "protek"]) {
    const artist = catalog.artists.find((a) => a.slug === slug && a.is_published && !a.deleted_at);
    if (artist && !slides.some((s) => s.banner.kind === "artist" && s.banner.id === artist.id)) slides.push({ key: artist.id, banner: { ...DEFAULT_MUSIC_HOME.banner, kind: "artist", id: artist.id, text: "Meet the artist. Discover the music." }, promo: false });
  }
  if (!slides.length && catalog.artists.some((a) => a.is_published && !a.deleted_at)) slides.push({ key: "featured", banner, promo: false });
  if (!live) slides.push({ key: "coming-soon", banner: DEFAULT_MUSIC_HOME.banner, promo: true });
  return slides;
}

/** Saved layouts keep working when a row is added or removed later. */
export function readMusicHome(value: unknown): MusicHome {
  const saved = (value && typeof value === "object" ? value : {}) as Partial<MusicHome>;
  const known = (Array.isArray(saved.rows) ? saved.rows : []).filter((r) => MUSIC_ROWS.some(([key]) => key === r?.key)).map((r) => ({ key: r.key, on: r.on !== false })).filter((r, i, all) => all.findIndex((a) => a.key === r.key) === i);
  return { banner: { ...DEFAULT_MUSIC_HOME.banner, ...saved.banner }, rows: [...known, ...DEFAULT_MUSIC_HOME.rows.filter((r) => !known.some((k) => k.key === r.key))] };
}
export const musicHomeQuery = queryOptions({
  queryKey: ["music", "home"], meta: { persist: false }, staleTime: 60_000,
  queryFn: async () => { const { data, error } = await supabase.from("cms_settings").select("value").eq("key", "musicHome").maybeSingle(); if (error) throw new Error(error.message); return readMusicHome(data?.value); },
});

/** Uses the visible catalogue only: real play rankings, account history and a stable daily rotation. */
export function musicHomeSections(catalog: MusicCatalog, recentIds: string[], day: string, listener = "") {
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
    recent: recent.slice(0, 10),
    popular: [...catalog.songs].filter((s) => (catalog.popular[s.id] ?? 0) > 0).sort((a, b) => (catalog.popular[b.id] ?? 0) - (catalog.popular[a.id] ?? 0) || a.id.localeCompare(b.id)).slice(0, 10),
    artists: [...catalog.artists].sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || a.sort_order - b.sort_order || a.name.localeCompare(b.name)).slice(0, 20),
    playlists: catalog.playlists.filter((p) => p.trackIds.length > 0).sort((a, b) => b.trackIds.reduce((n, id) => n + affinity(id), 0) - a.trackIds.reduce((n, id) => n + affinity(id), 0) || a.sort_order - b.sort_order).slice(0, 20),
    releases: newestSongs(catalog).slice(0, 12),
    albums: catalog.albums.filter((a) => a.is_featured).slice(0, 20),
    daily: [...pool.slice(rotation), ...pool.slice(0, rotation)].slice(0, 8),
  };
}

/** Live performances must be explicitly classified, never inferred from a performer's name. */
export function musicVideoSections(titles: Title[]) {
  const live = (t: Title) => t.kind === "Concert" || /^(live performance|live performances|concert)$/i.test(t.category.trim());
  return { videos: titles.filter((t) => t.kind === "Music" && !live(t)), performances: titles.filter((t) => (t.kind === "Music" || t.kind === "Concert") && live(t)) };
}
