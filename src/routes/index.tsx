import { PpvEvents } from "@/components/ppv-events";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Play,
  Tv,
  CalendarDays,
  Bell,
  Plus,
  Sparkles,
  Heart,
  Clock,
  ArrowRight,
  Radio as RadioIcon,
  Info,

} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Row } from "@/components/row";
import { useBrandColor } from "@/hooks/use-brand-color";
import type { Channel } from "@/lib/catalog";
import { TitleCard } from "@/components/title-card";
import { ChannelArtwork } from "@/components/channel-artwork";
import { ChannelPlayIndicator } from "@/components/channel-play-indicator";

import { SponsorBanner } from "@/components/sponsor-banner";
import { useCmsChannels, useCmsTitles, useCmsEvents, useCmsCollections, useCmsSetting } from "@/lib/cms-catalog";
import { defaultHero, type HeroConfig, type HeroCta } from "@/lib/homepage-defaults";
import { useLikes, useProgress } from "@/lib/personal";
import { useViewerProfiles } from "@/lib/viewer-profiles";
import { selectPersonalRecommendations } from "@/lib/recommendations";
import { KidsHome } from "@/components/kids-home";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { LandingPage } from "@/components/landing-page";
import { BrandLoader } from "@/components/brand-loader";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { selectFeaturedOnDemand, selectTrendingOnDemand } from "@/lib/featured-on-demand";
import { ppvSlideEligible } from "@/lib/ppv";
import { heroCtaHash } from "@/lib/hero-targets";

import heroImg from "@/assets/hero-broadcast.jpg";
import ch1 from "@/assets/channel-1.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Lettflix — Live TV, Radio, Podcasts & On-Demand" },
      { name: "description", content: "One subscription. Live channels, radio, podcasts, events and premium on-demand entertainment — all in one broadcast-grade ecosystem." },
      { property: "og:title", content: "Lettflix — Live TV, Radio, Podcasts & On-Demand" },
      { property: "og:description", content: "The future of digital broadcasting. Discover live channels and on-demand content from broadcasters, ministries and creators worldwide." },
    ],
  }),
  component: HomeRoute,
});

function HomeRoute() {
  const { user, loading } = useAuth();
  const { active } = useViewerProfiles();
  if (loading) return <BrandLoader variant="full" label="Tuning in" />;
  if (!user) return <LandingPage />;
  if (active?.kids) return <KidsHome profileName={active.name} />;
  return <Index />;
}


function formatEventDate(iso: string) {
  const d = new Date(iso);
  const date = d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  const time = d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", timeZoneName: "short" });
  return { date, time };
}

const COLLECTION_GRADIENTS = [
  "linear-gradient(135deg, oklch(0.24 0.59 359.4), oklch(0.36 0.59 359.4))",
  "linear-gradient(135deg, oklch(0.55 0.22 300), oklch(0.45 0.20 220))",
  "linear-gradient(135deg, oklch(0.65 0.20 60), oklch(0.45 0.18 30))",
  "linear-gradient(135deg, oklch(0.55 0.20 220), oklch(0.35 0.18 260))",
  "linear-gradient(135deg, oklch(0.55 0.20 145), oklch(0.35 0.15 200))",
  "linear-gradient(135deg, oklch(0.35 0.15 280), oklch(0.20 0.12 240))",
  "linear-gradient(135deg, oklch(0.55 0.22 25), oklch(0.30 0.18 15))",
  "linear-gradient(135deg, oklch(0.48 0.20 190), oklch(0.28 0.15 250))",
];

function Index() {
  const { value: hero } = useCmsSetting<HeroConfig>("hero", defaultHero);
  const { data: eligibleSpotlights = [] } = useQuery({ queryKey: ["ppv-spotlight-ids"], queryFn: async () => {
    const result = await supabase.rpc("public_ppv_spotlight_ids");
    if (result.error) throw result.error;
    return (result.data ?? []).map(item => item.id);
  }, staleTime: 0, refetchInterval: 15000 });
  const { channels } = useCmsChannels();
  const { titles } = useCmsTitles();
  const { events } = useCmsEvents(8);
  const { collections: cmsCollections } = useCmsCollections();
  const { items: progressItems } = useProgress();
  const { ids: likedIds } = useLikes();
  const { active: viewer } = useViewerProfiles();
  const recommendations = useMemo(() => selectPersonalRecommendations(titles, progressItems, likedIds), [titles, progressItems, likedIds]);

  const liveNow = useMemo(() => {
    // Lettflix Movies always leads the Live Right Now row.
    const live = channels.filter((c) => c.isLive);
    return [...live.filter((c) => c.id === "lettflix-movies"), ...live.filter((c) => c.id !== "lettflix-movies")].slice(0, 10);
  }, [channels]);
  const featuredChannels = useMemo(() => {
    const trending = channels.filter((c) => c.trending);
    return (trending.length ? trending : channels).slice(0, 10);
  }, [channels]);
  const { data: trendingRankings = [] } = useQuery({
    queryKey: ["trending-on-demand-rankings"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("trending_on_demand_rankings");
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
  const trending = useMemo(() => selectTrendingOnDemand(titles, trendingRankings), [titles, trendingRankings]);
  const { data: onDemandRankings = [] } = useQuery({
    queryKey: ["featured-on-demand-rankings"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("featured_on_demand_rankings");
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
  const featuredOnDemand = useMemo(() => selectFeaturedOnDemand(titles, onDemandRankings), [titles, onDemandRankings]);

  const continueWatching = useMemo(() => {
    return progressItems
      .slice()
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((p) => {
        const t = titles.find((x) => x.id === p.titleId);
        return t ? { t, pct: p.positionPct } : null;
      })
      .filter((x): x is { t: (typeof titles)[number]; pct: number } => !!x)
      .slice(0, 6);
  }, [progressItems, titles]);

  const cmsSlides = useMemo(
    () =>
      (hero.slides ?? []).filter(
        (x) => x && x.visible !== false && ppvSlideEligible(x.ppvEventId, eligibleSpotlights) && (x.imageUrl || x.title || x.badge || x.description || x.contentId),
      ),
    [hero, eligibleSpotlights],
  );
  const heroSlides = useMemo(() => {
    const mainVisible =
      hero.visible !== false && Boolean(hero.imageUrl || hero.title || hero.badge || hero.description);
    const main = {
      isLegacy: true,
      imageUrl: hero.imageUrl || heroImg,
      badge: hero.badge,
      badgeMeta: hero.badgeMeta,
      title: hero.title,
      titleAccent: hero.titleAccent,
      description: hero.description,
    } as (typeof cmsSlides)[number] & { isLegacy?: boolean };
    const list = [
      ...(mainVisible ? [main] : []),
      ...cmsSlides.map((s) => ({ ...s, isLegacy: false })),
    ];
    return list.length ? list : [main];
  }, [cmsSlides, hero]);
  const [slideIdx, setSlideIdx] = useState(0);
  useEffect(() => {
    if (heroSlides.length < 2) return;
    const t = setInterval(() => setSlideIdx((i) => (i + 1) % heroSlides.length), hero.intervalMs ?? 6000);
    return () => clearInterval(t);
  }, [heroSlides.length, hero.intervalMs]);
  const activeSlide = heroSlides[Math.min(slideIdx, heroSlides.length - 1)] ?? heroSlides[0];
  const isLegacy = Boolean((activeSlide as { isLegacy?: boolean }).isLegacy);
  const activeBadge = activeSlide.badge ?? "";
  const activeBadgeMeta = (activeSlide.badgeMeta ?? "").replace(
    /^\d+/,
    String(channels.filter((c) => c.isLive).length || channels.length),
  );
  const activeTitle = activeSlide.title ?? "";
  const activeAccent = activeSlide.titleAccent ?? "";
  const activeDesc = activeSlide.description ?? "";
  const linkedTitle = useMemo(
    () => (activeSlide.contentId ? titles.find((t) => t.id === activeSlide.contentId) : undefined),
    [activeSlide.contentId, titles],
  );
  const activeMeta =
    activeSlide.meta ||
    (linkedTitle ? [linkedTitle.category, linkedTitle.kind, String(linkedTitle.year), linkedTitle.rating].filter(Boolean).join(" · ") : "");
  const hasHeroText = Boolean(activeBadge || activeTitle || activeAccent || activeDesc || activeMeta);
  const heroCtas = useMemo<HeroCta[]>(() => {
    if (isLegacy) {
      return [hero.primaryCta, hero.secondaryCta, hero.tertiaryCta].filter(
        (c): c is { label: string; to: string } => Boolean(c?.label && c?.to),
      );
    }
    // Blank CTA fields mean the CTA is turned off for this slide.
    const contentPath = activeSlide.contentId ? `/movies/${activeSlide.contentId}` : "";
    return [activeSlide.primaryCta, activeSlide.secondaryCta, activeSlide.tertiaryCta].flatMap((c) => {
      const to = c?.to || contentPath;
      if (!c?.label || !to) return [];
      return [{ label: c.label, to, ...(c.hash ? { hash: c.hash } : {}) }];
    });
  }, [isLegacy, hero, activeSlide]);



  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />

      {/* HERO — Netflix-style rounded showcase card */}
      <section className="px-3 sm:px-6 lg:px-10 pt-3 lg:pt-5">
        <div className="mx-auto max-w-[1480px]">
          <div className="relative isolate overflow-hidden rounded-2xl lg:rounded-3xl border border-white/10 bg-elevated/40 shadow-[0_40px_100px_-40px_rgba(0,0,0,0.9)]">
            <div className="relative aspect-[3/4] sm:aspect-[16/10] lg:aspect-[21/9] max-h-[78vh] w-full">
              {heroSlides.map((s, i) => {
                const src = s.imageUrl || heroImg;
                return (
                  <div
                    key={i}
                    className="absolute inset-0 overflow-hidden transition-opacity duration-1000"
                    style={{ opacity: i === slideIdx ? 1 : 0 }}
                    aria-hidden={i !== slideIdx}
                  >
                    {/* Wide cinematic banner — designed to fill the frame edge-to-edge */}
                    <img
                      src={src}
                      alt={s.title || "Lettflix broadcast showcase"}
                      className="absolute inset-0 size-full object-cover"
                    />
                  </div>
                );
              })}

              {!isLegacy && activeSlide.contentId && (
                <Link
                  to="/movies/$titleId"
                  params={{ titleId: activeSlide.contentId }}
                  aria-label={`Watch ${activeTitle || "featured video"}`}
                  className="absolute inset-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2"
                />
              )}

              {hasHeroText && (
                <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
              )}

              {/* Content — bottom left */}
              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 lg:p-12">
                <div className="max-w-xl text-left">
                  {(activeBadge || activeBadgeMeta) && (
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/45 backdrop-blur border border-white/15 text-[11px] sm:text-xs font-medium">
                      {activeBadge && <span className="live-pulse text-primary">{activeBadge}</span>}
                      {activeBadgeMeta && <span className="text-white/80">· {activeBadgeMeta}</span>}
                    </div>
                  )}
                  {(activeTitle || activeAccent) && (
                    <h1 className="mt-2.5 sm:mt-3 text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-[1.06] text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.6)]">
                      {activeTitle} {activeAccent && <span className="text-primary">{activeAccent}</span>}
                    </h1>
                  )}
                  {activeMeta && (
                    <div className="mt-2 text-[11px] sm:text-xs text-white/75 font-medium">{activeMeta}</div>
                  )}
                  {activeDesc && (
                    <p className="mt-2 text-xs sm:text-sm text-white/80 line-clamp-2 sm:line-clamp-3 max-w-md">
                      {activeDesc}
                    </p>
                  )}
                  {heroCtas.length > 0 && (
                    <div className="mt-4 sm:mt-5 flex flex-row flex-wrap sm:flex-nowrap items-center gap-2.5">
                      {heroCtas.map((cta, i) => (
                        <Link
                          key={`${cta.to}-${i}`}
                          to={cta.to as never}
                          hash={(cta.hash ?? heroCtaHash(cta.to)) as never}
                          className={
                            i === 0
                              ? "inline-flex shrink-0 items-center justify-center gap-2 px-4 sm:px-6 h-9 sm:h-10 rounded-lg bg-white text-background text-sm font-semibold hover:bg-white/90 transition"
                              : i === 1
                                ? "inline-flex shrink-0 items-center justify-center gap-2 px-4 sm:px-6 h-9 sm:h-10 rounded-lg bg-white/20 text-white text-sm backdrop-blur border border-white/20 hover:bg-white/30 transition font-semibold"
                                : "inline-flex shrink-0 items-center justify-center gap-2 px-3.5 sm:px-5 h-9 sm:h-10 rounded-lg text-sm text-white/85 hover:text-white bg-white/10 hover:bg-white/20 transition font-medium"
                          }
                          style={i === 0 ? { boxShadow: "0 0 24px oklch(1 0 0 / 0.2)" } : undefined}
                        >
                          {i === 0 ? (
                            <Play className="size-4 fill-current" strokeWidth={2.5} />
                          ) : i === 1 ? (
                            <Info className="size-4" strokeWidth={2.4} />
                          ) : (
                            <CalendarDays className="size-4" />
                          )}
                          {cta.label}
                        </Link>
                      ))}
                    </div>
                  )}


                  {isLegacy && hero.stats?.length > 0 && (
                    <div className="mt-7 grid grid-cols-3 gap-4 sm:gap-6 max-w-md">
                      {hero.stats.map((s) => (
                        <div key={s.v}>
                          <div className="text-xl sm:text-2xl font-display font-bold text-white">{s.k}</div>
                          <div className="text-[11px] sm:text-xs text-white/65 mt-1">{s.v}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {heroSlides.length > 1 && (
                <div className="absolute bottom-3 right-4 sm:bottom-5 sm:right-6 flex gap-1.5 z-10">
                  {heroSlides.map((_, i) => (
                    <button
                      key={i}
                      aria-label={`Hero slide ${i + 1}`}
                      onClick={() => setSlideIdx(i)}
                      className={`h-1.5 rounded-full transition-all ${i === slideIdx ? "w-6 bg-white" : "w-1.5 bg-white/40"}`}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>



      {/* LIVE NOW */}
      {liveNow.length > 0 && (
        <Row
          title="Live Right Now"
          railClassName="live-channel-rail"
          subtitle="Tune into what's broadcasting across the network."
          action={
            <Link to="/channels" className="hidden sm:inline-flex items-center gap-1 text-sm text-[color:var(--secondary-foreground)] hover:text-foreground">
              All live <ArrowRight className="size-4" />
            </Link>
          }
        >
          {liveNow.map((c) => (
            <LiveNowCard key={c.id} c={c} />
          ))}
        </Row>
      )}

      {recommendations.length > 0 && (
        <Row title={viewer ? `Top picks for ${viewer.name}` : "Top picks for you"} subtitle="Based on this profile's likes and actual watching.">
          {recommendations.map((title) => <TitleCard key={title.id} t={title} portrait={false} layout="rail" />)}
        </Row>
      )}

      {/* FEATURED ON-DEMAND */}
      {featuredOnDemand.length > 0 && (
        <Row
          title="Featured On-Demand"
          subtitle="Most-watched movies, podcasts and series across all Lettflix channels."
          action={
            <Link to="/movies" className="hidden sm:inline-flex items-center gap-1 text-sm text-[color:var(--secondary-foreground)] hover:text-foreground">
              Browse all <ArrowRight className="size-4" />
            </Link>
          }
        >
          {featuredOnDemand.map((t) => (
            <TitleCard key={t.id} t={t} portrait={false} layout="rail" />
          ))}
        </Row>
      )}


      <PpvEvents layout="rail" />

      {/* FEATURED CHANNELS */}
      {featuredChannels.length > 0 && (
        <Row title="Featured Channels" subtitle="Premium broadcasters and trending networks.">
          {featuredChannels.map((c) => (
            <LiveNowCard key={c.id} c={c} />
          ))}
        </Row>
      )}

      {/* SPONSORED */}
      <SponsorBanner placement="home" includeSponsoredEvents />


      {/* TRENDING */}
      {trending.length > 0 && (
        <Row title="Trending On Lettflix" subtitle="Most watched across the platform this week.">
          {trending.map((t, i) => (
            <Link key={t.id} to="/movies/$titleId" params={{ titleId: t.id }} aria-label={`#${i + 1} ${t.title}`} className="group shrink-0 w-[78vw] sm:w-[330px] snap-start block">
              <div className="flex items-end">
              <span aria-hidden className="trending-rank shrink-0 -mr-3 sm:-mr-4 select-none font-black leading-[0.74] text-[96px] sm:text-[132px] tracking-[-0.08em]">{i + 1}</span>
              <div className="relative z-10 min-w-0 flex-1 rounded-xl overflow-hidden border border-border bg-elevated/50">
                <div className="relative aspect-video overflow-hidden">
                  <img src={t.hero || t.cover} alt={t.title} loading="lazy" className="size-full object-cover group-hover:scale-105 transition duration-500" />
                  <div className="absolute inset-0" style={{ background: "var(--gradient-card)" }} />
                  <div
                    className="absolute bottom-3 right-3 size-11 rounded-full bg-white/95 grid place-items-center opacity-0 group-hover:opacity-100 transition"
                    style={{
                      boxShadow: "0 0 0 3px oklch(0.55 0.22 25 / 0.4), 0 0 20px oklch(0.55 0.22 25 / 0.5), 0 0 45px oklch(0.55 0.22 25 / 0.22)",
                    }}
                  >
                    <Play className="size-5 text-background fill-current ml-0.5" />
                  </div>
                </div>
              </div>
              </div>
              <div className="mt-2.5 pl-12 sm:pl-16">
                <div className="font-semibold leading-tight line-clamp-1">{t.title}</div>
                <div className="text-xs text-[color:var(--muted-foreground)] mt-0.5">{t.kind} · {t.duration}</div>
              </div>
            </Link>
          ))}
        </Row>
      )}

      {/* CONTINUE WATCHING */}
      {continueWatching.length > 0 && (
        <Row title="Continue Watching" subtitle="Pick up where you left off.">
          {continueWatching.map(({ t, pct }) => {
            const remaining = Math.max(0, 100 - pct);
            return (
              <Link key={t.id} to="/movies/$titleId" params={{ titleId: t.id }} className="group shrink-0 w-[80vw] sm:w-[320px] snap-start rounded-xl overflow-hidden border border-border bg-elevated/50">
                <div className="relative aspect-video overflow-hidden">
                  <img src={t.hero || t.cover} alt={t.title} loading="lazy" className="size-full object-cover group-hover:scale-105 transition duration-500" />
                  <div className="absolute inset-0" style={{ background: "var(--gradient-card)" }} />
                  <div className="absolute inset-0 grid place-items-center opacity-0 group-hover:opacity-100 transition">
                    <div
                      className="size-14 rounded-full bg-white/95 grid place-items-center"
                      style={{
                        boxShadow: "0 0 0 3px oklch(0.55 0.22 25 / 0.4), 0 0 20px oklch(0.55 0.22 25 / 0.5), 0 0 45px oklch(0.55 0.22 25 / 0.22)",
                      }}
                    >
                      <Play className="size-5 text-background fill-current ml-0.5" />
                    </div>
                  </div>
                  <div className="absolute bottom-0 inset-x-0 h-1 bg-white/15">
                    <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <div className="p-4 flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold leading-tight line-clamp-1">{t.title}</div>
                    <div className="text-xs text-[color:var(--muted-foreground)] mt-0.5 flex items-center gap-1.5"><Clock className="size-3" /> {remaining > 0 ? `${remaining}% left` : "Almost done"}</div>
                  </div>
                  <Plus className="text-[color:var(--muted-foreground)] size-4" />
                </div>
              </Link>
            );
          })}
        </Row>
      )}

      {/* UPCOMING EVENTS */}
      {events.length > 0 && (
        <Row title="Upcoming Events" subtitle="Conferences, concerts and broadcasts coming soon.">
          {events.map((e) => {
            const { date, time } = formatEventDate(e.startsAt);
            return (
              <article key={e.id} className="group shrink-0 w-[85vw] sm:w-[340px] snap-start rounded-xl overflow-hidden border border-border bg-elevated/50">
                <div className="relative aspect-[16/10] overflow-hidden">
                  <img src={e.coverUrl || ch1} alt={e.name} loading="lazy" className="size-full object-cover group-hover:scale-105 transition duration-500" />
                  <div className="absolute inset-0" style={{ background: "var(--gradient-card)" }} />
                  <div className="absolute top-3 left-3 px-2.5 py-1.5 rounded bg-black/60 backdrop-blur text-xs text-white">
                    <div className="font-bold">{date}</div>
                    <div className="text-white/70 text-[11px]">{time}</div>
                  </div>
                </div>
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="font-semibold leading-tight line-clamp-2">{e.name}</div>
                  <button className="shrink-0 inline-flex items-center gap-1.5 text-xs font-semibold px-3 h-8 rounded-md bg-accent/15 text-accent border border-accent/30 hover:bg-accent/25 transition">
                    <Bell className="size-3.5" /> Remind
                  </button>
                </div>
              </article>
            );
          })}
        </Row>
      )}

      {/* FEATURED COLLECTIONS */}
      {cmsCollections.length > 0 && (
        <section className="mx-auto max-w-[1480px] px-6 lg:px-10 mt-14">
          <div className="flex items-end justify-between mb-5">
            <div>
              <h2 className="text-xl lg:text-2xl font-semibold tracking-tight">Featured Collections</h2>
              <p className="text-sm text-[color:var(--muted-foreground)] mt-1">Curated worlds across categories you love.</p>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5">
            {cmsCollections.slice(0, 8).map((col, i) => (
              <Link
                key={col.id}
                to="/collections/$collectionId"
                params={{ collectionId: col.slug }}
                className="group relative overflow-hidden rounded-xl border border-border p-5 h-32 flex flex-col justify-between hover:border-foreground/20 transition"
                style={{ background: COLLECTION_GRADIENTS[i % COLLECTION_GRADIENTS.length] }}
              >
                {col.isFeatured ? <Sparkles className="size-6 text-white/90" /> : <Heart className="size-6 text-white/90" />}
                <div>
                  <div className="font-semibold text-white">{col.name}</div>
                  <div className="text-xs text-white/70 line-clamp-1">{col.description ?? "Curated collection"}</div>
                </div>
                <ArrowRight className="absolute top-5 right-5 size-4 text-white/60 group-hover:text-white group-hover:translate-x-0.5 transition" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="mx-auto max-w-[1480px] px-6 lg:px-10 mt-20">
        <div className="relative overflow-hidden rounded-3xl border border-border bg-elevated/40 p-10 lg:p-16 text-center">
          <div className="absolute inset-0 -z-10" style={{ background: "var(--gradient-hero)" }} />
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-background/60 border border-border text-xs">
            <Sparkles className="size-3.5 text-accent" /> One subscription. Everything.
          </div>
          <h2 className="mt-5 text-3xl lg:text-5xl font-display font-extrabold tracking-tight max-w-3xl mx-auto leading-tight">
            Live television, radio, podcasts and on-demand — together at last.
          </h2>
          <p className="mt-4 text-[color:var(--secondary-foreground)] max-w-xl mx-auto">
            Join millions discovering channels, ministries and creators on the world's first unified broadcast ecosystem.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link to="/pricing" className="inline-flex items-center gap-2 px-7 h-12 rounded-md bg-[image:var(--gradient-live)] text-primary-foreground font-semibold shadow-[var(--shadow-glow)] hover:opacity-95 transition">
              Start Watching <ArrowRight className="size-4" />
            </Link>
            <Link to="/pricing" className="inline-flex items-center gap-2 px-7 h-12 rounded-md bg-elevated/80 border border-border hover:bg-elevated transition font-medium">
              <RadioIcon className="size-4" /> See Pricing
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}

function LiveNowCard({ c }: { c: Channel }) {
  const brand = useBrandColor(c.logoImg, c.banner);
  // Darken the brand colour so white text stays readable; maroon until a colour is found.
  const tint = (a: number) =>
    brand ? `color-mix(in oklab, rgb(${brand} / ${a}) 62%, rgb(0 0 0 / ${a}))` : `oklch(0.24 0.59 359.4 / ${a})`;
  return (
            <article
              className="group relative shrink-0 w-[80vw] sm:w-[300px] md:w-[340px] snap-start rounded-xl overflow-hidden border border-border bg-elevated/50 hover:border-primary/40 transition"
            >
              <Link to="/channels/$channelId" params={{ channelId: c.id }} hash="watch" className="block">
                <div className="relative aspect-video overflow-hidden">
                  <ChannelArtwork channel={c} alt={c.name} loading="lazy" className="size-full" />
                  <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, transparent 50%, ${tint(0.45)} 100%)` }} />
                  {c.isLive && <span className="absolute top-3 left-3 inline-flex items-center px-2 py-1 rounded text-[11px] font-bold tracking-wide bg-[image:var(--gradient-live)] text-primary-foreground live-pulse">
                    LIVE
                  </span>}
                  <span className="absolute top-3 right-3 text-[11px] px-2 py-1 rounded bg-black/60 backdrop-blur text-white/90 live-channel-viewers">
                    {c.viewers}<span className="live-channel-watching"> watching</span>
                  </span>
                  <ChannelPlayIndicator />
                </div>
                <div className="p-4 channel-card-info" style={{ background: `linear-gradient(180deg, ${tint(0.75)}, ${tint(0.95)})`, transition: "background 400ms" }}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 truncate text-xs font-semibold uppercase tracking-wider text-white/90">{c.category}</div>
                    <span className="text-white/70" aria-label="Reminder">
                      <Bell className="size-3.5" />
                    </span>
                  </div>
                  <div className="mt-1.5 font-semibold leading-tight line-clamp-1 text-white">{c.nowPlaying.title || "Live broadcast"}</div>
                  <div className="text-sm text-white/70 mt-0.5 truncate">{c.name}</div>
                </div>
              </Link>
            </article>
  );
}
