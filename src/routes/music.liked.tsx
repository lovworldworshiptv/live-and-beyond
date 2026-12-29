import { createFileRoute, Link } from "@tanstack/react-router";
import { songsByIds, totalTime, type MusicCatalog } from "@/lib/music-catalog";
import { LoadFailed, StateMessage } from "@/components/page-parts";
import { BrandLoader } from "@/components/brand-loader";
import { Button } from "@/components/ui/button";
import { PlayButtons, WithMusic } from "@/components/music/music-shell";
import { SongList } from "@/components/music/song-list";
import { useMusicLibrary } from "@/components/music/use-library";

export const Route = createFileRoute("/music/liked")({
  head: () => ({ meta: [{ title: "Liked Songs — LETT Music" }, { name: "description", content: "Songs you liked on LETT Music." }, { name: "robots", content: "noindex" }] }),
  component: () => <WithMusic>{(catalog) => <Liked catalog={catalog} />}</WithMusic>,
});
function Liked({ catalog }: { catalog: MusicCatalog }) {
  const { saved, loading, failed, signedIn } = useMusicLibrary();
  if (loading) return <BrandLoader variant="section" label="Loading your songs" />;
  if (failed) return <LoadFailed what="Your liked songs" />;
  const songs = songsByIds(catalog, saved.tracks);
  return (
    <>
      <h1 className="type-display">Liked Songs</h1>
      {songs.length ? <><p className="mt-2 text-sm text-secondary-foreground">{songs.length} {songs.length === 1 ? "song" : "songs"} · {totalTime(songs)}</p><div className="mb-4 mt-5 flex flex-wrap items-center gap-2"><PlayButtons songs={songs} source="library" /></div><SongList label="Liked songs" songs={songs} source="library" /></>
        : <StateMessage title={signedIn ? "No liked songs yet" : "Sign in to see your liked songs"} description="Tap the heart on any song to keep it here." action={<Button asChild className="h-11">{signedIn ? <Link to="/music">Find music</Link> : <Link to="/auth" search={{ redirect: "/music/liked" }}>Sign in</Link>}</Button>} />}
    </>
  );
}
