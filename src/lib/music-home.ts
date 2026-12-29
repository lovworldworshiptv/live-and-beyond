import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const MUSIC_ROWS = [["recent", "Recently played"], ["forYou", "Made for you"], ["releases", "New releases"], ["artists", "Artists"], ["playlists", "Lettflix playlists"], ["popular", "Popular songs"], ["songs", "Songs"], ["videos", "Music videos"]] as const;
export type MusicRowKey = (typeof MUSIC_ROWS)[number][0];
export type MusicHome = { banner: { kind: "auto" | "none" | "album" | "artist" | "playlist"; id: string; title: string; text: string; image: string | null }; rows: { key: MusicRowKey; on: boolean }[] };
export const DEFAULT_MUSIC_HOME: MusicHome = { banner: { kind: "auto", id: "", title: "", text: "", image: null }, rows: MUSIC_ROWS.map(([key]) => ({ key, on: true })) };

/** Saved layouts keep working when a row is added or removed later. */
export function readMusicHome(value: unknown): MusicHome {
  const saved = (value && typeof value === "object" ? value : {}) as Partial<MusicHome>;
  const known = (Array.isArray(saved.rows) ? saved.rows : []).filter((r) => MUSIC_ROWS.some(([key]) => key === r?.key)).map((r) => ({ key: r.key, on: r.on !== false }));
  return { banner: { ...DEFAULT_MUSIC_HOME.banner, ...saved.banner }, rows: [...known, ...DEFAULT_MUSIC_HOME.rows.filter((r) => !known.some((k) => k.key === r.key))] };
}
export const musicHomeQuery = queryOptions({
  queryKey: ["music", "home"], meta: { persist: false }, staleTime: 60_000,
  queryFn: async () => { const { data, error } = await supabase.from("cms_settings").select("value").eq("key", "musicHome").maybeSingle(); if (error) throw new Error(error.message); return readMusicHome(data?.value); },
});
