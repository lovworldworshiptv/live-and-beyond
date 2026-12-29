import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Plus } from "lucide-react";
import { getMusicShare } from "@/lib/music.functions";
import { shareHead } from "@/lib/music-head";
import { albumSongs, totalTime, type MusicCatalog } from "@/lib/music-catalog";
import { LoadFailed } from "@/components/page-parts";
import { ShareMenu } from "@/components/share-menu";
import { Button } from "@/components/ui/button";
import { AlbumTile, CollectionHeader, Missing, PlayButtons, Shelf, WithMusic } from "@/components/music/music-shell";
import { SongList } from "@/components/music/song-list";
import { useMusicLibrary } from "@/components/music/use-library";

export const Route = createFileRoute("/music/album/$slug")({
  loader: ({ params }) => getMusicShare({ data: { kind: "album", key: params.slug } }).catch(() => null),
  head: ({ loaderData }) => shareHead(loaderData ?? null, "Album"),
  errorComponent: () => <LoadFailed what="This album" />,
  notFoundComponent: () => <Missing what="album" />,
  component: Page,
});
function Page() { const { slug } = Route.useParams(); return <WithMusic>{(catalog) => <AlbumPage catalog={catalog} slug={slug} />}</WithMusic>; }

function AlbumPage({ catalog, slug }: { catalog: MusicCatalog; slug: string }) {
  const { saved, toggle } = useMusicLibrary();
  const album = catalog.albums.find((a) => a.slug === slug);
  if (!album) return <Missing what="album" />;
  const songs = albumSongs(catalog, album.id);
  const artists = album.artistIds.flatMap((id) => catalog.artists.find((a) => a.id === id) ?? []);
  const more = catalog.albums.filter((a) => a.id !== album.id && a.artistIds.some((id) => album.artistIds.includes(id)));
  const on = saved.albums.includes(album.id);
  return (
    <>
      <CollectionHeader art={album.cover_url} eyebrow={album.album_type === "ep" ? "EP" : album.album_type === "single" ? "Single" : "Album"} title={album.title}
        detail={<>{artists.map((a, i) => <span key={a.id}>{i > 0 && ", "}<Link to="/music/artist/$slug" params={{ slug: a.slug }} className="font-medium text-foreground hover:underline">{a.name}</Link></span>)}<span> · {[album.release_date?.slice(0, 4), `${songs.length} ${songs.length === 1 ? "song" : "songs"}`, totalTime(songs)].filter(Boolean).join(" · ")}</span></>}>
        <PlayButtons songs={songs} source="album" />
        <Button variant="secondary" className="h-11" aria-pressed={on} onClick={() => void toggle("album", album.id)}>{on ? <Check /> : <Plus />}{on ? "Saved" : "Save"}</Button>
        <ShareMenu title={album.title} subtitle={artists.map((a) => a.name).join(", ")} verb="Listen to" image={album.cover_url} path={`/music/album/${album.slug}`} />
      </CollectionHeader>
      <div className="mt-8"><SongList label={`Songs on ${album.title}`} songs={songs} source="album" numbered /></div>
      <div className="mt-8 max-w-3xl space-y-2 text-sm text-muted-foreground">{album.description && <p className="whitespace-pre-line text-secondary-foreground">{album.description}</p>}{album.release_date && <p>Released {new Date(`${album.release_date}T00:00:00Z`).toLocaleDateString("en", { dateStyle: "long", timeZone: "UTC" })}</p>}{album.copyright_line && <p>{album.copyright_line}</p>}</div>
      {more.length > 0 && <Shelf title={`More by ${artists[0]?.name}`}>{more.map((a) => <AlbumTile key={a.id} album={a} catalog={catalog} />)}</Shelf>}
    </>
  );
}
