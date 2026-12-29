import { pageHead } from "@/lib/music-head";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useCmsTitles } from "@/lib/cms-catalog";
import { albumSongs, artistSongs, songsByIds, type MusicCatalog } from "@/lib/music-catalog";
import { musicHomeQuery, DEFAULT_MUSIC_HOME, musicHomeSections, musicVideoSections, type MusicHome, type MusicRowKey } from "@/lib/music-home";
import { StateMessage } from "@/components/page-parts";
import { TitleCard } from "@/components/title-card";
import { Button } from "@/components/ui/button";
import { AlbumTile, ArtistTile, PlaylistTile, PlayButtons, WithMusic } from "@/components/music/music-shell";
import { HomeShelf, HomeSongTile } from "@/components/music/home-shelves";

export const Route = createFileRoute("/music/")({
  head: () => pageHead("LETT Music — Gospel songs on Lettflix", "Stream songs from Loveworld Gospel Entertainers, included with Lettflix."),
  component: () => <WithMusic>{(catalog) => <MusicHomePage catalog={catalog} />}</WithMusic>,
});

function useRecentIds() {
  const { user } = useAuth();
  return useQuery({ queryKey: ["music", "recent", user?.id ?? null], meta: { persist: false }, enabled: !!user, queryFn: async () => {
    const { data, error } = await supabase.from("music_plays").select("track_id").eq("user_id", user!.id).order("created_at", { ascending: false }).limit(200);
    if (error) throw new Error(error.message);
    return [...new Set(data.map((p) => p.track_id))];
  } }).data ?? [];
}

function Banner({ catalog, setting }: { catalog: MusicCatalog; setting: MusicHome["banner"] }) {
  if (setting.kind === "none") return null;
  const album = setting.kind === "album" ? catalog.albums.find((a) => a.id === setting.id) : undefined;
  const artist = setting.kind === "artist" ? catalog.artists.find((a) => a.id === setting.id) : setting.kind === "auto" ? catalog.artists.find((a) => a.is_featured) ?? catalog.artists[0] : undefined;
  const playlist = setting.kind === "playlist" ? catalog.playlists.find((p) => p.id === setting.id) : undefined;
  if (!album && !artist && !playlist) return null;
  const songs = album ? albumSongs(catalog, album.id) : artist ? artistSongs(catalog, artist.id) : songsByIds(catalog, playlist!.trackIds);
  const image = setting.image || album?.cover_url || artist?.banner_url || artist?.photo_url || playlist?.cover_url || null;
  const by = album?.artistIds.flatMap((id) => catalog.artists.find((a) => a.id === id)?.name ?? []).join(", ");
  const title = setting.title || album?.title || artist?.name || playlist?.title;
  return (
    <section aria-label="Featured" className="relative isolate overflow-hidden rounded-lg bg-surface">
      {image && <img src={image} alt="" aria-hidden="true" fetchPriority="high" className="absolute inset-0 -z-10 size-full scale-125 object-cover opacity-50 blur-3xl" />}
      <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:gap-8 sm:p-8">
        {image && <img src={image} alt="" width={208} height={208} fetchPriority="high" className={`size-40 object-cover sm:size-52 ${artist ? "rounded-full" : "rounded-md"}`} />}
        <div className="min-w-0"><h1 className="type-cinema break-words">{title}</h1><p className="mt-3 max-w-xl text-secondary-foreground">{setting.text || (album ? `${album.album_type === "ep" ? "EP" : album.album_type === "single" ? "Single" : "Album"} by ${by}` : artist ? "Featured artist" : playlist?.description)}</p>
          <div className="mt-5 flex flex-wrap items-center gap-2"><PlayButtons songs={songs} source={album ? "album" : artist ? "artist" : "playlist"} /><Button asChild variant="ghost" className="h-11">{album ? <Link to="/music/album/$slug" params={{ slug: album.slug }}>See the {album.album_type === "album" ? "album" : "release"}</Link> : artist ? <Link to="/music/artist/$slug" params={{ slug: artist.slug }}>Meet the artist</Link> : <Link to="/music/playlist/$id" params={{ id: playlist!.id }}>See the playlist</Link>}</Button></div></div>
      </div>
    </section>
  );
}

function MusicHomePage({ catalog }: { catalog: MusicCatalog }) {
  const home = useQuery(musicHomeQuery).data ?? DEFAULT_MUSIC_HOME;
  const { user } = useAuth();
  const recentIds = useRecentIds();
  const cms = useCmsTitles();
  const data = musicHomeSections(catalog, recentIds, new Date().toISOString().slice(0, 10), user?.id ?? "");
  const video = musicVideoSections(cms.titles);
  const songs = (key: "recent" | "popular" | "releases" | "daily", title: string, description: string, empty: string) => <HomeShelf title={title} description={description} {...(!data[key].length ? { empty } : {})}>{data[key].map((song, index) => <HomeSongTile key={song.id} song={song} songs={data[key]} index={index} ranked={key === "popular"} />)}</HomeShelf>;
  const videos = (key: "videos" | "performances", title: string, description: string) => <HomeShelf title={title} description={description} landscape {...(!video[key].length ? { empty: cms.loading ? "Loading videos…" : cms.error ? "Videos couldn't load. Reload to try again." : "Published videos will appear here when available." } : {})}>{video[key].map((t) => <TitleCard key={t.id} t={t} shape="landscape" />)}</HomeShelf>;
  const rows: Record<MusicRowKey, ReactNode> = {
    downloads: <HomeShelf title="Available for free downloads" description="Songs approved for you to keep." empty="No songs are available for file download yet. You can still stream published songs below." />,
    popular: songs("popular", "Trending songs", "Most played on LETT Music.", "Trending songs will appear as listeners play music."),
    artists: <HomeShelf title="Featured artists" description="Meet the voices of Loveworld Gospel entertainment." {...(!data.artists.length ? { empty: "Published artists will appear here." } : {})}>{data.artists.map((a) => <ArtistTile key={a.id} artist={a} />)}</HomeShelf>,
    recent: songs("recent", "Recently played", "Pick up where you left off.", user ? "Play a song to start your listening history." : "Sign in and play a song to start your listening history."),
    playlists: <HomeShelf title="Playlists for you" description={recentIds.length ? "Collections selected around your listening." : "Explore collections from LETT Music."} {...(!data.playlists.length ? { empty: "Published playlists and your own collections will appear here." } : {})}>{data.playlists.map((p) => <PlaylistTile key={p.id} playlist={p} catalog={catalog} />)}</HomeShelf>,
    releases: songs("releases", "New releases", "The latest songs, including new singles.", "New songs will appear here when published."),
    albums: <HomeShelf title="Featured albums" description="Releases selected by LETT Music." {...(!data.albums.length ? { empty: "Featured, published albums will appear here." } : {})}>{data.albums.map((a) => <AlbumTile key={a.id} album={a} catalog={catalog} />)}</HomeShelf>,
    videos: videos("videos", "Music videos", "Watch the music come to life."),
    forYou: songs("daily", "Daily Discover", recentIds.length ? "A daily selection, favouring songs you haven't heard." : "A fresh way into the catalogue, selected each day.", "Your daily selection will appear when songs are published."),
    performances: videos("performances", "Live performances", "Concerts and performances, ready to watch."),
  };
  return <>
    <Banner catalog={catalog} setting={home.banner} />
    {!catalog.songs.length && <StateMessage title="Songs are on the way" description="LETT Music has no published songs yet. Explore the shelves below." />}
    {home.rows.filter((r) => r.on).map((r) => <div key={r.key}>{rows[r.key]}</div>)}
    <p className="mt-14 text-sm text-secondary-foreground">Are you a Loveworld Gospel Entertainer? <Link to="/music/join" className="inline-flex min-h-11 items-center text-link underline underline-offset-4">Become a LETT Music artist</Link></p>
  </>;
}
