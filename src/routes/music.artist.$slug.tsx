import { createFileRoute } from "@tanstack/react-router";
import { Check, UserPlus } from "lucide-react";
import { getMusicShare } from "@/lib/music.functions";
import { shareHead } from "@/lib/music-head";
import { appearsOn, artistSongs, songsByIds, type MusicCatalog } from "@/lib/music-catalog";
import { useCmsTitles } from "@/lib/cms-catalog";
import { LoadFailed } from "@/components/page-parts";
import { ShareMenu } from "@/components/share-menu";
import { TitleCard } from "@/components/title-card";
import { Button } from "@/components/ui/button";
import { AlbumTile, CollectionHeader, Missing, PlayButtons, Shelf, WithMusic } from "@/components/music/music-shell";
import { SongList } from "@/components/music/song-list";
import { useMusicLibrary } from "@/components/music/use-library";

export const Route = createFileRoute("/music/artist/$slug")({
  loader: ({ params }) => getMusicShare({ data: { kind: "artist", key: params.slug } }).catch(() => null),
  head: ({ loaderData }) => shareHead(loaderData ?? null, "Artist"),
  errorComponent: () => <LoadFailed what="This artist" />,
  notFoundComponent: () => <Missing what="artist" />,
  component: Page,
});
function Page() { const { slug } = Route.useParams(); return <WithMusic>{(catalog) => <ArtistPage catalog={catalog} slug={slug} />}</WithMusic>; }

function ArtistPage({ catalog, slug }: { catalog: MusicCatalog; slug: string }) {
  const { saved, toggle } = useMusicLibrary();
  const artist = catalog.artists.find((a) => a.slug === slug);
  const name = artist?.name.toLowerCase() ?? "";
  const videos = useCmsTitles().titles.filter((t) => t.kind === "Music" && !!name && t.title.toLowerCase().includes(name));
  if (!artist) return <Missing what="artist" />;
  const songs = artistSongs(catalog, artist.id);
  const albums = catalog.albums.filter((a) => a.artistIds.includes(artist.id));
  const guest = appearsOn(catalog, artist.id);
  const pinned = artist.pinned_track_id ? songsByIds(catalog, [artist.pinned_track_id]) : [];
  const following = saved.artists.includes(artist.id);
  const links = Object.entries((artist.social_links ?? {}) as Record<string, string>).filter(([, url]) => /^https?:\/\//i.test(url));
  return (
    <>
      {artist.banner_url && <div className="relative -mt-3 mb-6 aspect-[3/1] max-h-80 w-full overflow-hidden rounded-lg bg-surface"><img src={artist.banner_url} alt="" aria-hidden="true" className="poster-backdrop absolute inset-0 size-full object-cover" /><img src={artist.banner_url} alt="" className="relative size-full object-contain" /></div>}
      <CollectionHeader art={artist.photo_url} round eyebrow="Artist" title={artist.name} detail={`${songs.length} ${songs.length === 1 ? "song" : "songs"}`}>
        <PlayButtons songs={songs} source="artist" />
        <Button variant="secondary" className="h-11" aria-pressed={following} onClick={() => void toggle("artist", artist.id)}>{following ? <Check /> : <UserPlus />}{following ? "Following" : "Follow"}</Button>
        <ShareMenu title={artist.name} subtitle="Artist on LETT Music" verb="Listen to" image={artist.photo_url} path={`/music/artist/${artist.slug}`} />
      </CollectionHeader>
      {pinned.length > 0 && <section className="mt-10"><h2 className="type-section mb-2">Artist's pick</h2><SongList label="Artist's pick" songs={pinned} source="artist" /></section>}
      {songs.length > 0 && <section className="mt-10"><h2 className="type-section mb-2">Songs</h2><SongList label="Songs" songs={songs} source="artist" /></section>}
      {albums.length > 0 && <Shelf title="Albums, EPs and singles">{albums.map((a) => <AlbumTile key={a.id} album={a} catalog={catalog} />)}</Shelf>}
      {guest.length > 0 && <section className="mt-10"><h2 className="type-section mb-2">Appears on</h2><SongList label="Appears on" songs={guest} source="artist" /></section>}
      {videos.length > 0 && <section className="mt-10"><h2 className="type-section mb-4">Music videos</h2><div data-rail="landscape" className="media-rail scrollbar-none">{videos.map((t) => <TitleCard key={t.id} t={t} shape="landscape" />)}</div></section>}
      {(artist.biography || links.length > 0) && <section className="mt-10 max-w-3xl"><h2 className="type-section mb-3">About</h2>{artist.biography && <p className="whitespace-pre-line leading-relaxed text-secondary-foreground">{artist.biography}</p>}{links.length > 0 && <ul className="mt-3 flex flex-wrap gap-x-5">{links.map(([key, url]) => <li key={key}><a href={url} target="_blank" rel="noreferrer noopener" className="inline-flex min-h-11 items-center capitalize text-link">{key}</a></li>)}</ul>}</section>}
    </>
  );
}
