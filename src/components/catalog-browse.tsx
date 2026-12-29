import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Play } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CardSkeletons, FilterChip, LoadFailed, PageIntro, SearchField, StateMessage } from "@/components/page-parts";
import { MovieArtwork } from "@/components/movie-artwork";
import { titleCase } from "@/lib/title-case";
import { TitleCard } from "@/components/title-card";
import { Pagination } from "@/components/pagination";
import { SponsorBanner } from "@/components/sponsor-banner";
import { useCmsTitles } from "@/lib/cms-catalog";
import { Button } from "@/components/ui/button";
import type { Title } from "@/lib/catalog";

const PAGE_SIZE = 12;

export type CatalogBrowseProps = {
  kinds: Title["kind"][];
  heading: string;
  subheading: string;
  /** Card shape for the main grid. */
  shape?: "portrait" | "landscape" | "square";
  placement?: string;
};

export function CatalogBrowse({
  kinds,
  heading,
  subheading,
  shape = "portrait",
  placement = "movies",
}: CatalogBrowseProps) {
  const { titles: all, loading, error } = useCmsTitles();
  const titles = useMemo(() => all.filter((t) => kinds.includes(t.kind)), [all, kinds]);

  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState("All");
  const [page, setPage] = useState(1);

  const genreList = useMemo(
    () => ["All", ...Array.from(new Set(titles.map((t) => t.category))).sort()],
    [titles],
  );

  const featuredList = useMemo(() => {
    const feat = titles.filter((t) => t.featured);
    return feat.length ? feat : titles.slice(0, 1);
  }, [titles]);
  const [featIdx, setFeatIdx] = useState(0);
  useEffect(() => {
    if (featuredList.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setFeatIdx((i) => (i + 1) % featuredList.length), 6500);
    return () => clearInterval(t);
  }, [featuredList.length]);
  const featured = featuredList[Math.min(featIdx, featuredList.length - 1)];

  const filtered = useMemo(
    () =>
      titles.filter(
        (t) =>
          (genre === "All" || t.category === genre) &&
          (query === "" || t.title.toLowerCase().includes(query.toLowerCase())),
      ),
    [titles, genre, query],
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const cardShape = shape === "portrait" ? "poster" : shape;
  const gridClass = shape === "square" ? "grid-square" : shape === "landscape" ? "grid-wide" : "grid-poster";
  const filtering = query !== "" || genre !== "All";
  const clear = () => { setQuery(""); setGenre("All"); setPage(1); };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main>
        <section className="page-shell page-top">
          <PageIntro title={heading} description={subheading}>
            {titles.length > 0 && (
              <SearchField label={`Search ${heading.toLowerCase()}`} value={query} onChange={(value) => { setQuery(value); setPage(1); }} />
            )}
          </PageIntro>
          {error ? <LoadFailed what={heading} /> : loading ? (
            <div role="status" aria-label={`Loading ${heading.toLowerCase()}`} className={`mt-8 ${gridClass}`}><CardSkeletons shape={cardShape} count={12} /></div>
          ) : titles.length === 0 ? (
            <StateMessage
              title={`No ${heading.toLowerCase()} published yet`}
              description="New titles appear here as soon as a channel publishes them."
              action={<Button asChild className="h-11"><Link to="/channels">Browse live channels</Link></Button>}
            />
          ) : null}
        </section>

        {featured && !filtering && (
          <section className="page-shell section-gap" aria-label={`Featured ${heading.toLowerCase()}`}>
            <div className={`grid items-center gap-5 overflow-hidden rounded-lg bg-surface ${shape === "square" ? "p-5 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-8 sm:p-8 lg:grid-cols-[16rem_minmax(0,1fr)]" : "md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:gap-0"}`}>
              <Link to="/movies/$titleId" params={{ titleId: featured.id }} aria-label={`Open ${titleCase(featured.title)}`} className={`art-frame block ${shape === "square" ? "aspect-square w-40 rounded-md sm:w-full" : "aspect-video"}`}>
                <MovieArtwork src={shape === "square" ? featured.cover : featured.hero} fallbackSrc={shape === "square" ? featured.hero : featured.cover} alt="" fetchPriority="high" className="size-full object-cover" />
              </Link>
              <div className={`min-w-0 ${shape === "square" ? "" : "p-5 pt-0 md:p-8 lg:p-12"}`}>
                <h2 className={shape === "square" ? "type-section" : "type-cinema !text-3xl lg:!text-5xl"}>{titleCase(featured.title)}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{[featured.category && titleCase(featured.category), featured.year, featured.duration, featured.rating].filter(Boolean).join(", ")}</p>
                {featured.synopsis && <p className="mt-3 max-w-xl text-base leading-relaxed text-secondary-foreground line-clamp-3">{featured.synopsis}</p>}
                <div className="mt-5 flex flex-wrap gap-3">
                  <Link to="/movies/$titleId" params={{ titleId: featured.id }} className="inline-flex h-11 items-center gap-2 rounded-md bg-foreground px-5 text-sm font-semibold text-background transition-colors duration-200 hover:bg-secondary-foreground active:opacity-80">
                    <Play className="size-4 fill-current" /> {kinds.includes("Podcast") ? "Listen now" : "Watch now"}
                  </Link>
                </div>
                {featuredList.length > 1 && (
                  <div className="-ml-2 mt-3 flex">
                    {featuredList.map((f, i) => (
                      <button key={f.id} type="button" aria-label={`Show ${titleCase(f.title)}`} aria-current={i === featIdx} onClick={() => setFeatIdx(i)} className="grid h-11 w-8 place-items-center">
                        <span className={`h-1.5 rounded-full transition-[width] duration-200 ${i === featIdx ? "w-6 bg-foreground" : "w-1.5 bg-foreground/50"}`} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        <SponsorBanner placement={placement} />

        {titles.length > 0 && (
          <section className="page-shell section-gap">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <h2 className="type-section">All {heading.toLowerCase()}</h2>
              <p role="status" className="text-sm text-muted-foreground">
                {filtered.length} of {titles.length} titles{totalPages > 1 && `, page ${currentPage} of ${totalPages}`}
              </p>
            </div>

            {genreList.length > 2 && (
              <div role="group" aria-label="Filter by genre" className="mt-4 flex gap-2 overflow-x-auto scrollbar-none py-1">
                {genreList.map((g) => (
                  <FilterChip key={g} selected={genre === g} onClick={() => { setGenre(g); setPage(1); }}>{titleCase(g)}</FilterChip>
                ))}
              </div>
            )}

            {filtered.length === 0 ? (
              <StateMessage title="No titles match those filters" description="Try a different word or genre." action={<Button className="h-11" onClick={clear}>Clear filters</Button>} />
            ) : (
              <div className={`mt-5 ${gridClass}`}>
                {pageItems.map((t) => (
                  <TitleCard key={t.id} t={t} shape={cardShape} />
                ))}
              </div>
            )}

            <Pagination page={currentPage} totalPages={totalPages} onPage={setPage} />
          </section>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
