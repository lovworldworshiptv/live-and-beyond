import { Link } from "@tanstack/react-router";
import { ArrowRight, Play, ShieldCheck, Users } from "lucide-react";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";
import { Row } from "./row";
import { TitleCard } from "./title-card";
import { MovieArtwork } from "./movie-artwork";
import { Button } from "./ui/button";
import { useCmsTitles } from "@/lib/cms-catalog";
import { useLikes, useProgress } from "@/lib/personal";
import { selectPersonalRecommendations } from "@/lib/recommendations";

export function KidsHome({ profileName }: { profileName: string }) {
  const { titles, loading } = useCmsTitles();
  const { items: progress } = useProgress();
  const { ids: likes } = useLikes();
  const featured = titles[0];
  const picks = selectPersonalRecommendations(titles, progress, likes);
  const continuing = progress.flatMap((entry) => {
    const title = titles.find((item) => item.id === entry.titleId);
    return title && entry.positionPct > 0 && entry.positionPct < 95 ? [{ title, pct: entry.positionPct }] : [];
  });

  return <div className="min-h-screen bg-background text-foreground">
    <SiteHeader />
    <main>
      <section className="px-3 pt-3 sm:px-6 lg:px-10 lg:pt-5">
        <div className="relative mx-auto max-w-[1480px] overflow-hidden rounded-3xl border border-border bg-elevated">
          {featured && <MovieArtwork src={featured.hero} fallbackSrc={featured.cover} alt="" className="absolute inset-0 size-full object-cover opacity-45" />}
          <div className="absolute inset-0 bg-gradient-to-r from-background via-background/85 to-background/30" />
          <div className="relative flex min-h-[360px] items-center px-5 py-12 sm:min-h-[420px] sm:px-10 lg:px-14">
            <div className="max-w-xl">
              <p className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3 py-1.5 text-xs font-semibold text-accent"><ShieldCheck className="size-4" />{profileName}'s Kids profile</p>
              <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">Stories and shows made for kids.</h1>
              <p className="mt-4 max-w-lg text-sm text-secondary-foreground sm:text-base">Only published titles categorized Kids or Children appear here. Likes and watching shape this profile's own picks.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                {featured && <Button asChild className="h-11 px-6"><Link to="/movies/$titleId" params={{ titleId: featured.id }}><Play className="fill-current" />Play {featured.title}</Link></Button>}
                <Button asChild variant="secondary" className="h-11"><Link to="/profiles"><Users />Switch profile</Link></Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {picks.length > 0 && <Row title={`Top picks for ${profileName}`} subtitle="Based on this profile's likes and watching.">{picks.map((title) => <TitleCard key={title.id} t={title} portrait={false} layout="rail" />)}</Row>}
      {continuing.length > 0 && <Row title={`Continue watching for ${profileName}`}>{continuing.map(({ title, pct }) => <div key={title.id} className="shrink-0"><TitleCard t={title} portrait={false} layout="rail" /><progress aria-label={`${title.title} viewing progress`} value={pct} max={100} className="mt-2 h-1.5 w-full accent-accent" /></div>)}</Row>}
      {titles.length > 0 && <Row title="Kids & Children" subtitle="Every published title available to this profile." action={<Link to="/movies" className="hidden items-center gap-1 text-sm text-secondary-foreground hover:text-foreground sm:inline-flex">Browse all <ArrowRight className="size-4" /></Link>}>{titles.map((title) => <TitleCard key={title.id} t={title} portrait={false} layout="rail" />)}</Row>}
      {!loading && titles.length === 0 && <section className="mx-auto max-w-3xl px-6 py-20 text-center"><h2 className="text-2xl font-semibold">No Kids titles published yet</h2><p className="mt-3 text-sm text-muted-foreground">This catalogue will fill automatically when creators publish content categorized Kids or Children. Other content stays hidden.</p><Button asChild variant="outline" className="mt-6"><Link to="/profiles">Choose another profile</Link></Button></section>}
    </main>
    <SiteFooter />
  </div>;
}
