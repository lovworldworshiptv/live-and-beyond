import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useCmsTitles } from "@/lib/cms-catalog";
import { albumSongs, artistSongs, newestSongs, songsByIds, type MusicCatalog, type MusicSong } from "@/lib/music-catalog";
import { musicHomeQuery, DEFAULT_MUSIC_HOME, type MusicHome, type MusicRowKey } from "@/lib/music-home";
import { StateMessage } from "@/components/page-parts";
import { TitleCard } from "@/components/title-card";
import { Button } from "@/components/ui/button";
import { AlbumTile, ArtistTile, PlaylistTile, PlayButtons, Shelf, WithMusic } from "@/components/music/music-shell";
import { SongList } from "@/components/music/song-list";

export const Route = createFileRoute("/music/")({
  head: () => ({ meta: [{ title: "LETT Music — Gospel songs on Lettflix" }, { name: "description", content: "Stream songs from Loveworld Gospel Entertainers, included with Lettflix." }, { property: "og:title", content: "LETT Music — Gospel songs on Lettflix" }, { property: "og:description", content: "Stream songs from Loveworld Gospel Entertainers, included with Lettflix." }] }),
  component: () => <WithMusic>{(catalog) => <MusicHomePage catalog={catalog} />}</WithMusic>,
});

function useRecentIds() {
  const { user } = useAuth();
  return useQuery({ queryKey: ["music", "recent", user?.id ?? null], meta: { persist: false }, enabled: !!user, queryFn: async () => {
    const { data, error } = await supabase.from("music_plays").select("track_id").order("created_at", { ascending: false }).limit(200);
    if (error) throw new Error(error.message);
    return [...new Set(data.map((p) => p.track_id))];
  } }).data ?? [];
}

function Banner({ catalog, setting }: { catalog: MusicCatalog; setting: MusicHome["banner"] }) {
  if (setting.kind === "none") return null;
  const album = setting.kind === "album" ? catalog.albums.find((a) => a.id === setting.id) : setting.kind === "auto" ? catalog.albums.find((a) => a.is_featured) ?? catalog.albums[0] : undefined;
  const artist = setting.kind === "artist" ? catalog.artists.find((a) => a.id === setting.id) : setting.kind === "auto" && !album ? catalog.artists.find((a) => a.is_featured) ?? catalog.artists[0] : undefined;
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
        {image && <img src={image} alt="" width={208} height={208} className={`size-40 rounded-md object-cover sm:size-52 ${artist ? "sm:rounded-full" : ""}`} />}
        <div className="min-w-0"><h1 className="type-cinema break-words">{title}</h1><p className="mt-3 max-w-xl text-secondary-foreground">{setting.text || (album ? `${album.album_type === "ep" ? "EP" : album.album_type === "single" ? "Single" : "Album"} by ${by}` : artist ? "Featured artist" : playlist?.description)}</p>
          <div className="mt-5 flex flex-wrap items-center gap-2"><PlayButtons songs={songs} source={album ? "album" : artist ? "artist" : "playlist"} /><Button asChild variant="ghost" className="h-11">{album ? <Link to="/music/album/$slug" params={{ slug: album.slug }}>See the {album.album_type === "album" ? "album" : "release"}</Link> : artist ? <Link to="/music/artist/$slug" params={{ slug: artist.slug }}>Meet the artist</Link> : <Link to="/music/playlist/$id" params={{ id: playlist!.id }}>See the playlist</Link>}</Button></div></div>
      </div>
    </section>
  );
}

function SongSection({ title, songs, source }: { title: string; songs: MusicSong[]; source: "other" | "library" }) {
  return songs.length ? <section className="mt-10"><h2 className="type-section mb-2">{title}</h2><SongList label={title} songs={songs} source={source} /></section> : null;
}

function MusicHomePage({ catalog }: { catalog: MusicCatalog }) {
  const home = useQuery(musicHomeQuery).data ?? DEFAULT_MUSIC_HOME;
  const recentIds = useRecentIds();
  const videos = useCmsTitles().titles.filter((t) => t.kind === "Music");
  const recent = songsByIds(catalog, recentIds).slice(0, 6);
  const heard = new Set(recentIds);
  const likedArtists = new Set(songsByIds(catalog, recentIds).map((s) => s.artistId));
  const genres = new Set(songsByIds(catalog, recentIds).flatMap((s) => s.genre ?? []));
  const forYou = catalog.songs.filter((s) => !heard.has(s.id) && (likedArtists.has(s.artistId) || (s.genre && genres.has(s.genre)))).slice(0, 8);
  const popular = [...catalog.songs].filter((s) => catalog.popular[s.id]).sort((a, b) => catalog.popular[b.id]! - catalog.popular[a.id]!).slice(0, 10);
  const lettflix = catalog.playlists.filter((p) => !p.owner_user_id && p.trackIds.length);
  // A small catalogue would show the same few songs in every row, so song rows wait until they add something.
  const large = catalog.songs.length > 12;
  const rows: Record<MusicRowKey, ReactNode> = {
    recent: <SongSection title="Recently played" songs={recent} source="library" />,
    forYou: large && recentIds.length >= 3 && forYou.length >= 4 ? <SongSection title="Made for you" songs={forYou} source="other" /> : null,
    releases: catalog.albums.length ? <Shelf title="New releases">{catalog.albums.slice(0, 20).map((a) => <AlbumTile key={a.id} album={a} catalog={catalog} />)}</Shelf> : null,
    artists: catalog.artists.length ? <Shelf title="Artists">{catalog.artists.map((a) => <ArtistTile key={a.id} artist={a} />)}</Shelf> : null,
    playlists: lettflix.length ? <Shelf title="Lettflix playlists">{lettflix.map((p) => <PlaylistTile key={p.id} playlist={p} catalog={catalog} />)}</Shelf> : null,
    popular: popular.length >= 4 && (large || !recent.length) ? <SongSection title="Popular songs" songs={popular} source="other" /> : null,
    songs: catalog.songs.length && (popular.length < 4 || large) ? <SongSection title={large ? "New songs" : "Songs"} songs={newestSongs(catalog).slice(0, 10)} source="other" /> : null,
    videos: videos.length ? <section className="mt-10"><h2 className="type-section mb-4">Music videos</h2><div data-rail="landscape" className="media-rail scrollbar-none">{videos.map((t) => <TitleCard key={t.id} t={t} shape="landscape" />)}</div></section> : null,
  };
  const banner = <Banner catalog={catalog} setting={home.banner} />;
  return (
    <>
      {catalog.songs.length ? banner : <StateMessage title="Songs are on the way" description="LETT Music has no published songs yet. Music videos are ready to watch below." />}
      {home.rows.filter((r) => r.on).map((r) => <div key={r.key}>{rows[r.key]}</div>)}
      <p className="mt-14 text-sm text-secondary-foreground">Are you a Loveworld Gospel Entertainer? <Link to="/music/join" className="inline-flex min-h-11 items-center text-link underline underline-offset-4">Become a LETT Music artist</Link></p>
    </>
  );
}
