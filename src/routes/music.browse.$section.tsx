import { createFileRoute, Link } from "@tanstack/react-router";
import { pageHead } from "@/lib/music-head";
import type { MusicCatalog } from "@/lib/music-catalog";
import { musicPage } from "@/lib/music-home";
import { BrandLoader } from "@/components/brand-loader";
import { PageIntro, StateMessage } from "@/components/page-parts";
import { Button } from "@/components/ui/button";
import { Missing, PlayButtons, WithMusic } from "@/components/music/music-shell";
import { SongList } from "@/components/music/song-list";
import { useMusicSections, type MusicSection } from "@/components/music/music-sections";

/** The full page behind each home row and side menu item. */
export const Route = createFileRoute("/music/browse/$section")({
  head: ({ params }) => {
    const page = musicPage(params.section);
    const head = pageHead(`${page?.title ?? "Page not found"} — LETT Music`, page ? `${page.title} from Loveworld Gospel Entertainers on LETT Music.` : "This LETT Music page isn't available.");
    // A listener's own history, and addresses that lead nowhere, stay out of search engines.
    return !page || page.key === "recent" ? { meta: [...head.meta, { name: "robots", content: "noindex" }] } : head;
  },
  component: Page,
});

function Page() {
  const { section } = Route.useParams();
  const page = musicPage(section);
  return page ? <WithMusic>{(catalog) => <SectionPage key={section} catalog={catalog} page={page} />}</WithMusic> : <Missing what="page" />;
}

function SectionPage({ catalog, page }: { catalog: MusicCatalog; page: NonNullable<ReturnType<typeof musicPage>> }) {
  const sections = useMusicSections(catalog, true);
  const shown: MusicSection = page.key === "songs"
    ? { description: "Every song on LETT Music, from A to Z.", empty: "Published songs will appear here.", tiles: [], songs: [...catalog.songs].sort((a, b) => a.title.localeCompare(b.title)) }
    : sections[page.key];
  const { songs, tiles } = shown;
  return (
    <>
      <PageIntro title={page.title} description={shown.description} />
      {songs?.length ? <><div className="mb-4 mt-6 flex flex-wrap items-center gap-2"><PlayButtons songs={songs} source="other" /></div><SongList label={page.title} songs={songs} source="other" /></>
        : tiles.length ? <div className={`mt-8 ${shown.landscape ? "grid-wide" : "grid-square"}`}>{tiles}</div>
          : shown.loading ? <BrandLoader variant="section" label={`Loading ${page.title}`} />
          : <StateMessage title="Nothing here yet" description={shown.empty} action={<Button asChild variant="secondary" className="h-11"><Link to="/music">Go to Music home</Link></Button>} />}
    </>
  );
}
