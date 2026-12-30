import { titleCase } from "@/lib/title-case";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Play, Info } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Row } from "@/components/row";
import { TitleCard } from "@/components/title-card";
import { CardSkeletons, LoadFailed, StateMessage } from "@/components/page-parts";
import { useCmsTitles } from "@/lib/cms-catalog";
import { useLikes, useProgress } from "@/lib/personal";
import { selectPersonalRecommendations } from "@/lib/recommendations";
import { useViewerProfiles } from "@/lib/viewer-profiles";
import { useAccountProfile } from "@/lib/account-profile";
import { MovieArtwork } from "@/components/movie-artwork";

export const Route = createFileRoute("/movies/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Movies — Lettflix" },
      { name: "description", content: "Discover and watch the published movie catalogue on Lettflix." },
      { property: "og:title", content: "Movies — Lettflix" },
      { property: "og:description", content: "Films, concerts and documentaries on demand from Lettflix." },
    ],
  }),
  component: Movies,
});

function Movies() {
  const { titles: all, loading, error } = useCmsTitles();
  const titles = useMemo(() => all.filter((t) => t.kind === "Film"), [all]);
  const { items: progress } = useProgress();
  const { ids: likedIds } = useLikes();
  const { active } = useViewerProfiles();
  const recommendations = useMemo(() => selectPersonalRecommendations(titles, progress, likedIds), [titles, progress, likedIds]);
  const { profile: account } = useAccountProfile();
  const viewer = active?.name || account?.display_name;

  const featuredList = useMemo(() => {
    const f = titles.filter((t) => t.featured);
    return f.length ? f : titles.slice(0, 1);
  }, [titles]);
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    if (featuredList.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setIdx((i) => (i + 1) % featuredList.length), 8000);
    return () => clearInterval(id);
  }, [featuredList.length]);
  const featured = featuredList[Math.min(idx, featuredList.length - 1)];

  const byId = new Map(titles.map((t) => [t.id, t] as const));
  const continuing = progress.flatMap((p) => {
    const t = byId.get(p.titleId);
    return t && p.positionPct > 0 && p.positionPct < 98 ? [{ t, pct: p.positionPct }] : [];
  });
  const newest = [...titles].sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
  const categories = [...new Set(titles.map((t) => t.category))].filter(Boolean);

  if (!featured)
    return (
      <div className="min-h-screen bg-background text-foreground">
        <SiteHeader />
        <main className="page-shell page-top">
          <h1 className="type-display">Movies</h1>
          {error ? <LoadFailed what="Movies" /> : loading ? (
            <div role="status" aria-label="Loading movies" className="grid-poster mt-8"><CardSkeletons shape="poster" count={12} /></div>
          ) : (
            <StateMessage title="No movies published yet" description="Live channels are on air in the meantime." action={<Link to="/channels" className="inline-flex h-11 items-center rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground">Browse channels</Link>} />
          )}
        </main>
        <SiteFooter />
      </div>
    );

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader overlay />

      <section className="relative isolate h-[70svh] min-h-[440px] max-h-[760px] overflow-hidden">
        {featuredList.map((f, i) => (
          <MovieArtwork key={f.id} src={f.hero} fallbackSrc={f.cover} alt="" fetchPriority={i === 0 ? "high" : "low"} className="absolute inset-0 size-full object-cover transition-opacity duration-300" style={{ opacity: i === idx ? 1 : 0 }} />
        ))}
        <div className="absolute inset-0 bg-linear-to-r from-background/85 via-background/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-background to-transparent" />
        <div className="page-shell relative flex h-full items-end pb-6 sm:pb-10">
          <div className="w-full min-w-0 max-w-2xl">
            <h1 className="type-cinema break-words">{titleCase(featured.title)}</h1>
            <p className="mt-3 text-sm text-foreground sm:text-base">{[featured.category && titleCase(featured.category), featured.year, featured.duration, featured.rating].filter(Boolean).join(", ")}</p>
            {featured.synopsis && <p className="mt-3 hidden max-w-xl text-base leading-relaxed text-secondary-foreground line-clamp-3 sm:block">{featured.synopsis}</p>}
            <div className="cta-row mt-5 flex flex-wrap gap-3">
              <Link to="/movies/$titleId" params={{ titleId: featured.id }} className="inline-flex h-11 items-center gap-2 rounded-md bg-foreground px-6 text-sm font-semibold text-background transition-colors duration-200 hover:bg-secondary-foreground active:opacity-80"><Play className="size-5 fill-current" />Play</Link>
              <Link to="/movies/$titleId" params={{ titleId: featured.id }} className="inline-flex h-11 items-center gap-2 rounded-md bg-elevated px-6 text-sm font-semibold transition-colors duration-200 hover:bg-surface active:opacity-80"><Info className="size-5" />More info</Link>
            </div>
          </div>
        </div>
      </section>

      <div className="-mt-4">
        {continuing.length > 0 && (
          <Row title={viewer ? `Continue watching for ${viewer}` : "Continue watching"}>
            {continuing.map(({ t, pct }) => <TitleCard key={t.id} t={t} shape="landscape" preview={false} meta={`${Math.round(100 - pct)}% left`} />)}
          </Row>
        )}
        {recommendations.length > 0 && (
          <Row title={viewer ? `Top picks for ${viewer}` : "Top picks for you"} shape="poster">
            {recommendations.map((title) => <TitleCard key={title.id} t={title} />)}
          </Row>
        )}
        <Row title="New on Lettflix" shape="poster">
          {newest.slice(0, 12).map((t) => <TitleCard key={t.id} t={t} />)}
        </Row>
        {featuredList.length > 1 && (
          <Row title="Featured films" shape="poster">
            {featuredList.map((t) => <TitleCard key={t.id} t={t} />)}
          </Row>
        )}
        {categories.map((c) => (
          <Row key={c} title={titleCase(c)} shape="poster">
            {titles.filter((t) => t.category === c).map((t) => <TitleCard key={t.id} t={t} />)}
          </Row>
        ))}
      </div>
      <SiteFooter />
    </div>
  );
}
