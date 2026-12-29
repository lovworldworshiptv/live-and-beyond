import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useCmsTitles } from "@/lib/cms-catalog";
import type { MusicCatalog, MusicSong } from "@/lib/music-catalog";
import { musicHomeSections, musicVideoSections, type MusicRowKey } from "@/lib/music-home";
import { TitleCard } from "@/components/title-card";
import { AlbumTile, ArtistTile, PlaylistTile } from "./music-shell";
import { HomeSongTile } from "./home-shelves";

function useRecentIds() {
  const { user } = useAuth();
  const query = useQuery({ queryKey: ["music", "recent", user?.id ?? null], meta: { persist: false }, enabled: !!user, queryFn: async () => {
    const { data, error } = await supabase.from("music_plays").select("track_id").eq("user_id", user!.id).order("created_at", { ascending: false }).limit(200);
    if (error) throw new Error(error.message);
    return [...new Set(data.map((p) => p.track_id))];
  } });
  return { ids: query.data ?? [], loading: query.isLoading, failed: query.isError };
}

export type MusicSection = { description: string; empty: string; tiles: ReactNode[]; loading?: boolean; songs?: MusicSong[]; landscape?: boolean };

/** What each home row holds. The row shows the first few; its own page asks for `all`. */
export function useMusicSections(catalog: MusicCatalog, all = false): Record<MusicRowKey, MusicSection> {
  const { user } = useAuth();
  const recent = useRecentIds();
  const cms = useCmsTitles();
  const data = musicHomeSections(catalog, recent.ids, new Date().toISOString().slice(0, 10), user?.id ?? "", all);
  const video = musicVideoSections(cms.titles);
  const songs = (list: MusicSong[], description: string, empty: string, ranked = false): MusicSection => ({ description, empty, songs: list, tiles: list.map((song, i) => <HomeSongTile key={song.id} song={song} songs={list} index={i} ranked={ranked} />) });
  const videos = (key: "videos" | "performances", description: string): MusicSection => ({ description, landscape: true, loading: cms.loading, empty: cms.loading ? "Loading videos…" : cms.error ? "Videos couldn't load. Reload to try again." : "Published videos will appear here when available.", tiles: video[key].map((t) => <TitleCard key={t.id} t={t} shape="landscape" />) });
  return {
    downloads: { description: "Songs approved for you to keep.", empty: "No songs are available for file download yet. You can still stream every published song.", tiles: [] },
    popular: songs(data.popular, "Most played on LETT Music.", "Trending songs will appear as listeners play music.", true),
    artists: { description: "Meet the voices of Loveworld Gospel entertainment.", empty: "Published artists will appear here.", tiles: data.artists.map((a) => <ArtistTile key={a.id} artist={a} />) },
    recent: { ...songs(data.recent, "Pick up where you left off.", recent.loading ? "Loading your history…" : recent.failed ? "Your history couldn't load. Reload to try again." : user ? "Play a song to start your listening history." : "Sign in and play a song to start your listening history."), loading: recent.loading },
    playlists: { description: recent.ids.length ? "Collections selected around your listening." : "Explore collections from LETT Music.", empty: "Published playlists and your own collections will appear here.", tiles: data.playlists.map((p) => <PlaylistTile key={p.id} playlist={p} catalog={catalog} />) },
    releases: songs(data.releases, "The latest songs, including new singles.", "New songs will appear here when published."),
    albums: { description: all ? "Every release on LETT Music." : "Releases selected by LETT Music.", empty: all ? "Published albums will appear here." : "Featured, published albums will appear here.", tiles: data.albums.map((a) => <AlbumTile key={a.id} album={a} catalog={catalog} />) },
    videos: videos("videos", "Watch the music come to life."),
    forYou: songs(data.daily, recent.ids.length ? "A daily selection, favouring songs you haven't heard." : "A fresh way into the catalogue, selected each day.", "Your daily selection will appear when songs are published."),
    performances: videos("performances", "Concerts and performances, ready to watch."),
  };
}
