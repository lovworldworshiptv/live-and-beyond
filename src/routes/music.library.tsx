import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Heart, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { songsByIds, type MusicCatalog } from "@/lib/music-catalog";
import { useOfflineSongs } from "@/lib/music-offline";
import { FilterChip, LoadFailed, StateMessage } from "@/components/page-parts";
import { BrandLoader } from "@/components/brand-loader";
import { Button } from "@/components/ui/button";
import { AlbumTile, ArtistTile, PlaylistTile, WithMusic } from "@/components/music/music-shell";
import { SongList } from "@/components/music/song-list";
import { useMusicLibrary } from "@/components/music/use-library";

const TABS = ["playlists", "artists", "albums", "songs", "offline"] as const;
type Tab = (typeof TABS)[number];
export const Route = createFileRoute("/music/library")({
  validateSearch: (s: Record<string, unknown>): { show?: Tab } => (TABS.includes(s["show"] as Tab) ? { show: s["show"] as Tab } : {}),
  head: () => ({ meta: [{ title: "Your library — LETT Music" }, { name: "description", content: "Your playlists, liked songs, albums and artists." }, { name: "robots", content: "noindex" }] }),
  component: () => <WithMusic>{(catalog) => <LibraryPage catalog={catalog} />}</WithMusic>,
});

function LibraryPage({ catalog }: { catalog: MusicCatalog }) {
  const { show = "playlists" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const client = useQueryClient();
  const { saved, loading, failed, signedIn, userId } = useMusicLibrary();
  const offlineIds = useOfflineSongs(userId);
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!signedIn) return <StateMessage title="Your music, in one place" description="Sign in to like songs, follow artists and make playlists." action={<Button asChild className="h-11"><Link to="/auth" search={{ redirect: "/music/library" }}>Sign in</Link></Button>} />;
  if (failed) return <LoadFailed what="Your library" />;
  if (loading) return <BrandLoader variant="section" label="Loading your library" />;
  const playlists = catalog.playlists.filter((p) => p.owner_user_id === userId || saved.playlists.includes(p.id));
  const albums = saved.albums.flatMap((id) => catalog.albums.find((a) => a.id === id) ?? []);
  const artists = saved.artists.flatMap((id) => catalog.artists.find((a) => a.id === id) ?? []);
  const songs = songsByIds(catalog, saved.tracks);
  const offlineSongs = songsByIds(catalog, offlineIds).filter((s) => s.download);
  async function create(title: string) {
    setBusy(true);
    const { data, error } = await supabase.from("music_playlists").insert({ owner_user_id: userId!, title: title.trim() }).select("id").single();
    setBusy(false);
    if (error) { toast.error("The playlist wasn't created. Try again."); return; }
    await client.invalidateQueries({ queryKey: ["music", "catalog"] });
    void navigate({ to: "/music/playlist/$id", params: { id: data.id } });
  }
  const empty = (title: string, description: string) => <StateMessage title={title} description={description} action={<Button asChild variant="secondary" className="h-11"><Link to="/music">Find music</Link></Button>} />;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="type-display">Library</h1><Button variant="secondary" className="h-11" onClick={() => setName("")}><Plus />New playlist</Button></div>
      {name !== null && <form className="mt-4 flex max-w-xl flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void create(name); }}><input autoFocus required maxLength={120} aria-label="Playlist name" placeholder="Playlist name" value={name} onChange={(e) => setName(e.target.value)} className="h-11 min-w-0 flex-1 basis-48 rounded-md bg-surface px-3" /><Button className="h-11" disabled={busy}>Create</Button><Button type="button" variant="ghost" className="h-11" onClick={() => setName(null)}>Cancel</Button></form>}
      <div role="group" aria-label="Show" className="scrollbar-none -mx-[var(--page-pad)] mt-5 flex gap-2 overflow-x-auto px-[var(--page-pad)]">{TABS.map((t) => <FilterChip key={t} selected={show === t} onClick={() => void navigate({ to: ".", search: { show: t }, replace: true })}>{t[0]!.toUpperCase() + t.slice(1)}</FilterChip>)}</div>
      <Link to="/music/liked" className="mt-6 flex min-h-16 max-w-xl items-center gap-4 rounded-md bg-surface p-3 hover:bg-elevated"><span className="grid size-12 place-items-center rounded-md bg-elevated"><Heart className="size-5 fill-current text-live-bright" /></span><span><span className="block font-medium">Liked Songs</span><span className="text-xs text-muted-foreground">{songs.length} {songs.length === 1 ? "song" : "songs"}</span></span></Link>
      <div className="mt-6">
        {show === "playlists" ? playlists.length ? <div className="grid-square">{playlists.map((p) => <PlaylistTile key={p.id} playlist={p} catalog={catalog} />)}</div> : empty("No playlists yet", "Make one above, or save a Lettflix playlist.")
          : show === "artists" ? artists.length ? <div className="grid-square">{artists.map((a) => <ArtistTile key={a.id} artist={a} />)}</div> : empty("No artists yet", "Follow an artist to hear about new releases.")
            : show === "albums" ? albums.length ? <div className="grid-square">{albums.map((a) => <AlbumTile key={a.id} album={a} catalog={catalog} />)}</div> : empty("No albums yet", "Save an album to find it here.")
              : show === "offline" ? offlineSongs.length ? <SongList label="Offline downloads" songs={offlineSongs} source="library" /> : empty("No offline songs yet", "Open a song's menu and choose Download offline to listen inside LETT Music without internet.")
                : songs.length ? <SongList label="Your songs" songs={songs} source="library" /> : empty("No songs yet", "Tap the heart on any song to keep it here.")}
      </div>
    </>
  );
}
