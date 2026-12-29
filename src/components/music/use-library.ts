import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

type Kind = "track" | "album" | "playlist";
type Saved = { tracks: string[]; albums: string[]; playlists: string[]; artists: string[] };
const EMPTY: Saved = { tracks: [], albums: [], playlists: [], artists: [] };
const COLUMN = { track: "track_id", album: "album_id", playlist: "playlist_id" } as const;
const LIST = { track: "tracks", album: "albums", playlist: "playlists", artist: "artists" } as const;

/** The signed-in account's saved songs, albums, playlists and followed artists, newest first. */
export function useMusicLibrary() {
  const { user } = useAuth();
  const client = useQueryClient();
  const navigate = useNavigate();
  const key = ["music", "library", user?.id ?? null];
  const query = useQuery({
    queryKey: key, meta: { persist: false }, enabled: !!user, staleTime: 60_000,
    queryFn: async (): Promise<Saved> => {
      const saved: { track_id: string | null; album_id: string | null; playlist_id: string | null }[] = [];
      for (;;) {
        const { data, error } = await supabase.from("music_library").select("track_id, album_id, playlist_id").order("created_at", { ascending: false }).order("id").range(saved.length, saved.length + 499);
        if (error) throw new Error(error.message);
        if (!data.length) break;
        saved.push(...data);
      }
      const { data: follows, error } = await supabase.from("music_follows").select("artist_id").order("created_at", { ascending: false }).limit(1000);
      if (error) throw new Error(error.message);
      const pick = (k: "track_id" | "album_id" | "playlist_id") => saved.flatMap((s) => s[k] ?? []);
      return { tracks: pick("track_id"), albums: pick("album_id"), playlists: pick("playlist_id"), artists: follows.map((f) => f.artist_id) };
    },
  });
  const saved = query.data ?? EMPTY;

  async function toggle(kind: Kind | "artist", id: string) {
    if (!user) { void navigate({ to: "/auth", search: { redirect: window.location.pathname } }); return; }
    if (!query.data) { toast.error("Your library hasn't loaded yet. Try again."); return; }
    const list = LIST[kind], on = saved[list].includes(id);
    await client.cancelQueries({ queryKey: key });
    client.setQueryData<Saved>(key, (s) => { const now = s ?? EMPTY; return { ...now, [list]: on ? now[list].filter((x) => x !== id) : [id, ...now[list]] }; });
    const { error } = kind === "artist"
      ? on ? await supabase.from("music_follows").delete().eq("user_id", user.id).eq("artist_id", id) : await supabase.from("music_follows").insert({ user_id: user.id, artist_id: id })
      : on ? await supabase.from("music_library").delete().eq("user_id", user.id).eq(COLUMN[kind], id) : await supabase.from("music_library").insert({ user_id: user.id, ...(kind === "track" ? { track_id: id } : kind === "album" ? { album_id: id } : { playlist_id: id }) });
    if (error && error.code !== "23505") toast.error("That wasn't saved. Try again.");
    else if (kind !== "track") toast.success(kind === "artist" ? (on ? "Unfollowed" : "Following") : on ? "Removed from your library" : "Saved to your library");
    void client.invalidateQueries({ queryKey: key });
  }
  return { saved, loading: !!user && query.isLoading, failed: query.isError, toggle, signedIn: !!user, userId: user?.id ?? null };
}
