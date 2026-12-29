import { PpvEvents } from "@/components/ppv-events";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Play, Pause, CalendarDays, Bell, ChevronRight, Info } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Row } from "@/components/row";
import { useBrandColor } from "@/hooks/use-brand-color";
import type { Channel } from "@/lib/catalog";
import { TitleCard } from "@/components/title-card";
import { ChannelArtwork } from "@/components/channel-artwork";
import { MovieArtwork } from "@/components/movie-artwork";
import { CardSkeletons, LoadFailed } from "@/components/page-parts";
import { Button } from "@/components/ui/button";
import { titleCase } from "@/lib/title-case";
import { ChannelPlayIndicator } from "@/components/channel-play-indicator";

import { SponsorBanner } from "@/components/sponsor-banner";
import { programmeTitle, useCmsChannels, useCmsTitles, useCmsEvents, useCmsCollections, useCmsSetting } from "@/lib/cms-catalog";
import { defaultHero, type HeroConfig, type HeroCta } from "@/lib/homepage-defaults";
import { useLikes, useProgress } from "@/lib/personal";
import { useViewerProfiles } from "@/lib/viewer-profiles";
import { selectPersonalRecommendations } from "@/lib/recommendations";
import { KidsHome } from "@/components/kids-home";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { LandingPage } from "@/components/landing-page";
import { BrandLoader } from "@/components/brand-loader";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { selectFeaturedOnDemand, selectTrendingOnDemand } from "@/lib/featured-on-demand";
import { ppvSlideEligible } from "@/lib/ppv";
import { heroCtaHash } from "@/lib/hero-targets";
import { heroSwipeStep, publishedChannelMeta } from "@/lib/homepage-hero";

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

function Index() {
  const { value: hero } = useCmsSetting<HeroConfig>("hero", defaultHero);
  const { data: eligibleSpotlights = [] } = useQuery({ queryKey: ["ppv-spotlight-ids"], queryFn: async () => {
    const result = await supabase.rpc("public_ppv_spotlight_ids");
    if (result.error) throw result.error;
    return (result.data ?? []).map(item => item.id);
  }, staleTime: 0, refetchInterval: 15000 });
  const { channels, loading: channelsLoading, error: channelsFailed } = useCmsChannels();
  const { titles, loading: titlesLoading, error: titlesFailed } = useCmsTitles();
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
      mobileImageUrl: hero.mobileImageUrl,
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
  const [rotating, setRotating] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setRotating(!motion.matches);
    update();
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (heroSlides.length < 2 || !rotating || interacting) return;
    const t = setInterval(() => setSlideIdx((i) => (i + 1) % heroSlides.length), Math.max(3000, hero.intervalMs ?? 6000));
    return () => clearInterval(t);
  }, [heroSlides.length, hero.intervalMs, rotating, interacting]);
  const selectSlide = (index: number) => {
    setRotating(false);
    setSlideIdx((index + heroSlides.length) % heroSlides.length);
  };
  const activeSlide = heroSlides[Math.min(slideIdx, heroSlides.length - 1)] ?? heroSlides[0];
  const isLegacy = Boolean((activeSlide as { isLegacy?: boolean }).isLegacy);
  const activeBadge = activeSlide.badge ?? "";
  const activeBadgeMeta = isLegacy ? publishedChannelMeta(channels.length, channelsLoading) : activeSlide.badgeMeta ?? "";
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

      {/* HERO */}
      <section className="page-shell pt-3 lg:pt-5">
        <div>
          <div className="relative isolate overflow-hidden rounded-lg bg-surface" role="region" aria-label="Homepage highlights"
            onMouseEnter={() => setInteracting(true)} onMouseLeave={() => setInteracting(false)}
            onFocusCapture={() => setInteracting(true)} onBlurCapture={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setInteracting(false); }}
            onTouchStart={(e) => { const touch = e.touches[0]; if (touch) touchStart.current = { x: touch.clientX, y: touch.clientY }; }}
            onTouchEnd={(e) => { const start = touchStart.current; const touch = e.changedTouches[0]; touchStart.current = null; if (!start || !touch) return; const step = heroSwipeStep(touch.clientX - start.x, touch.clientY - start.y); if (step) selectSlide(slideIdx + step); }}>
            <div className="relative min-h-[520px] sm:min-h-[480px] lg:min-h-0 aspect-[3/4] sm:aspect-[16/10] lg:aspect-[21/9] w-full">
              {heroSlides.map((s, i) => {
                const src = s.imageUrl || heroImg;
                return (
                  <div
                    key={i}
                    className="absolute inset-0 overflow-hidden transition-opacity duration-300 motion-reduce:transition-none"
                    style={{ opacity: i === slideIdx ? 1 : 0 }}
                    aria-hidden={i !== slideIdx}
                  >
                    {/* Wide cinematic banner — designed to fill the frame edge-to-edge */}
                    <picture>
                    {s.mobileImageUrl && <source media="(max-width: 767px)" srcSet={s.mobileImageUrl} />}
                    <img
                      src={src}
                      alt={s.title || "Lettflix broadcast showcase"}
                      width={1792} height={1008}
                      fetchPriority={i === 0 ? "high" : "low"}
                      loading={i === 0 ? "eager" : "lazy"}
                      className="absolute inset-0 size-full object-cover object-top"
                    />
                    </picture>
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
                <div className="absolute inset-0 pointer-events-none bg-linear-to-t from-background via-background/50 to-transparent" />
              )}

              {/* Content — bottom left */}
              <div className="absolute inset-x-0 bottom-0 p-5 pb-16 sm:p-8 sm:pb-16 lg:p-12 lg:pb-16">
                <div className="max-w-2xl text-left">
                  {(activeBadge || activeBadgeMeta) && (
                    <div className="flex flex-wrap items-center gap-3 text-sm font-medium">
                      {activeBadge && <span className="rounded-sm bg-primary px-2 py-1 text-xs font-semibold text-primary-foreground">{activeBadge}</span>}
                      {activeBadgeMeta && <span className="text-foreground">{activeBadgeMeta}</span>}
                    </div>
                  )}
                  {(activeTitle || activeAccent) && (
                    <h1 className="type-display mt-3 !text-3xl sm:!text-4xl lg:!text-5xl">
                      {[activeTitle, activeAccent].filter(Boolean).join(" ")}
                    </h1>
                  )}
                  {activeMeta && (
                    <div className="mt-2 text-sm font-medium text-secondary-foreground">{activeMeta}</div>
                  )}
                  {activeDesc && (
                    <p className="mt-3 max-w-lg text-sm leading-relaxed text-secondary-foreground line-clamp-2 sm:text-base sm:line-clamp-3">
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
                          className={`inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-md px-4 text-sm sm:px-5 font-semibold transition-colors duration-200 active:opacity-80 ${
                            i === 0 ? "bg-foreground text-background hover:bg-secondary-foreground" : "bg-elevated text-foreground hover:bg-surface"
                          }`}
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
                    <div className="mt-6 grid max-w-md grid-cols-3 gap-4 sm:gap-6">
                      {hero.stats.map((s) => (
                        <div key={s.v}>
                          <div className="text-xl sm:text-2xl font-display font-bold">{s.k}</div>
                          <div className="mt-1 text-sm text-secondary-foreground">{s.v}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {heroSlides.length > 1 && (
                <div className="absolute bottom-1 right-2 z-10 flex items-center sm:bottom-2 sm:right-4">
                  <button type="button" aria-label={rotating ? "Pause highlights" : "Play highlights"} onClick={() => setRotating((value) => !value)} className="grid size-11 place-items-center rounded-md hover:bg-background/60 focus-visible:outline focus-visible:outline-ring">
                    {rotating ? <Pause className="size-4" /> : <Play className="size-4" />}
                  </button>
                  {heroSlides.map((_, i) => (
                    <button
                      key={i}
                      aria-label={`Hero slide ${i + 1}`}
                      onClick={() => selectSlide(i)}
                      aria-current={i === slideIdx}
                      className="grid size-11 place-items-center rounded-md focus-visible:outline focus-visible:outline-ring"
                    >
                      <span className={`h-1.5 rounded-full transition-[width] duration-200 ${i === slideIdx ? "w-6 bg-foreground" : "w-1.5 bg-foreground/50"}`} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>



      {channelsFailed || titlesFailed ? (
        <div className="page-shell"><LoadFailed what={channelsFailed ? "Live channels" : "Movies and shows"} /></div>
      ) : null}

      {/* LIVE NOW */}
      {channelsLoading ? (
        <Row title="Live right now" shape="live"><CardSkeletons shape="wide" count={5} /></Row>
      ) : liveNow.length > 0 && (
        <Row title="Live right now" shape="live" subtitle="What's on air across the network." action={<RowLink to="/channels">All channels</RowLink>}>
          {liveNow.map((c) => (
            <LiveNowCard key={c.id} c={c} />
          ))}
        </Row>
      )}

      {/* CONTINUE WATCHING */}
      {continueWatching.length > 0 && (
        <Row title="Continue watching">
          {continueWatching.map(({ t, pct }) => {
            const remaining = Math.round(Math.max(0, 100 - pct));
            return <TitleCard key={t.id} t={t} shape="landscape" preview={false} meta={remaining > 0 ? `${remaining}% left` : "Almost done"} />;
          })}
        </Row>
      )}

      {recommendations.length > 0 && (
        <Row title={viewer ? `Top picks for ${viewer.name}` : "Top picks for you"} shape="poster" subtitle="Based on this profile's likes and actual watching.">
          {recommendations.map((title) => <TitleCard key={title.id} t={title} />)}
        </Row>
      )}

      {/* FEATURED ON-DEMAND */}
      {titlesLoading ? (
        <Row title="Featured on-demand" shape="poster"><CardSkeletons shape="poster" count={7} /></Row>
      ) : featuredOnDemand.length > 0 && (
        <Row title="Featured on-demand" shape="poster" subtitle="Most-watched movies, podcasts and series across all channels." action={<RowLink to="/movies">Browse all</RowLink>}>
          {featuredOnDemand.map((t) => (
            <TitleCard key={t.id} t={t} />
          ))}
        </Row>
      )}

      <PpvEvents layout="rail" />

      {/* FEATURED CHANNELS */}
      {featuredChannels.length > 0 && (
        <Row title="Featured channels" shape="wide">
          {featuredChannels.map((c) => (
            <LiveNowCard key={c.id} c={c} />
          ))}
        </Row>
      )}

      {/* SPONSORED */}
      <SponsorBanner placement="home" includeSponsoredEvents />

      {/* TRENDING */}
      {trending.length > 0 && (
        <Row title="Trending on Lettflix" shape="rank" subtitle="Most watched across the platform this week.">
          {trending.map((t, i) => (
            <Link key={t.id} to="/movies/$titleId" params={{ titleId: t.id }} aria-label={`Number ${i + 1}, ${titleCase(t.title)}`} className="group block rounded-md active:opacity-80">
              <div className="flex items-end">
                <span aria-hidden className="trending-rank -mr-3 shrink-0 select-none text-[96px] font-bold leading-[0.74] tracking-[-0.08em] sm:-mr-4 sm:text-[120px]">{i + 1}</span>
                <div className="art-frame z-10 aspect-video min-w-0 flex-1 rounded-md">
                  <MovieArtwork src={t.hero} fallbackSrc={t.cover} alt="" loading="lazy" className="size-full object-cover" />
                </div>
              </div>
              <div className="mt-3 pl-12 sm:pl-14">
                <div className="line-clamp-1 text-[0.9375rem] font-semibold leading-snug">{titleCase(t.title)}</div>
                <div className="mt-0.5 truncate text-sm text-muted-foreground">{t.kind}</div>
              </div>
            </Link>
          ))}
        </Row>
      )}

      {/* UPCOMING EVENTS */}
      {events.length > 0 && (
        <Row title="Upcoming events" shape="wide">
          {events.map((e) => {
            const { date, time } = formatEventDate(e.startsAt);
            return (
              <article key={e.id} className="group">
                <div className="art-frame aspect-video rounded-lg">
                  <img src={e.coverUrl || ch1} alt="" loading="lazy" className="size-full object-cover" />
                </div>
                <div className="mt-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="line-clamp-2 text-[0.9375rem] font-semibold leading-snug">{e.name}</h3>
                    <p className="mt-0.5 text-sm text-muted-foreground">{date}, {time}</p>
                  </div>
                  <button className="inline-flex h-11 shrink-0 items-center gap-2 rounded-md bg-elevated px-4 text-sm font-semibold transition-colors duration-200 hover:bg-surface">
                    <Bell className="size-4" /> Remind
                  </button>
                </div>
              </article>
            );
          })}
        </Row>
      )}

      {/* COLLECTIONS — quiet text tiles; collection artwork leads when it exists */}
      {cmsCollections.length > 0 && (
        <section className="page-shell section-gap">
          <h2 className="type-section mb-4">Collections</h2>
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 lg:gap-4">
            {cmsCollections.slice(0, 8).map((col) => (
              <Link
                key={col.id}
                to="/collections/$collectionId"
                params={{ collectionId: col.slug }}
                className="group relative isolate flex min-h-24 flex-col overflow-hidden rounded-lg bg-surface p-4 transition-colors duration-200 hover:bg-elevated active:opacity-80 sm:p-5"
              >
                {col.coverUrl && <img src={col.coverUrl} alt="" loading="lazy" className="absolute inset-0 -z-10 size-full object-cover opacity-40" />}
                <div className="font-display text-base font-semibold">{col.name}</div>
                {col.description && <div className="mt-1 line-clamp-2 text-sm text-secondary-foreground">{col.description}</div>}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="page-shell section-gap">
        <div className="flex flex-col gap-6 rounded-lg bg-surface p-6 sm:p-10 lg:flex-row lg:items-center lg:justify-between lg:p-12">
          <div className="max-w-2xl">
            <h2 className="type-section">One subscription for everything on Lettflix</h2>
            <p className="mt-2 text-base text-secondary-foreground">Live channels, radio, podcasts and on-demand films in one place.</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Button asChild className="h-11 px-6"><Link to="/channels">Start watching</Link></Button>
            <Button asChild variant="secondary" className="h-11 px-6"><Link to="/pricing">See pricing</Link></Button>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}

function RowLink({ to, children }: { to: "/channels" | "/movies"; children: string }) {
  return (
    <Link to={to} className="inline-flex h-11 shrink-0 items-center gap-1 text-sm font-medium text-secondary-foreground transition-colors duration-200 hover:text-foreground">
      {children} <ChevronRight className="size-4" />
    </Link>
  );
}

function LiveNowCard({ c }: { c: Channel }) {
  const brand = useBrandColor(c.logoImg, c.banner);
  const programme = programmeTitle(c);
  return (
    <Link
      to="/channels/$channelId"
      params={{ channelId: c.id }}
      hash="watch"
      className="group flex h-full flex-col overflow-hidden rounded-lg active:opacity-80"
      // The panel takes a muted tone from the channel's own artwork.
      style={{ background: brand ? `color-mix(in oklab, rgb(${brand}) 34%, var(--background))` : "var(--surface)" }}
    >
      <div className="art-frame aspect-video">
        <ChannelArtwork channel={c} alt="" loading="lazy" className="size-full" />
        {c.isLive && <span className="live-pulse absolute left-2 top-2 inline-flex items-center rounded-sm bg-primary px-2 py-1 text-xs font-semibold text-primary-foreground">Live</span>}
        {c.viewers && c.viewers !== "—" && <span className="absolute right-2 top-2 hidden rounded-sm bg-background/80 px-2 py-1 text-xs sm:block">{c.viewers} watching</span>}
        <ChannelPlayIndicator />
      </div>
      <div className="min-w-0 flex-1 px-3 py-3 sm:px-4">
        <div className="line-clamp-1 text-[0.9375rem] font-semibold leading-snug">{programme || c.name}</div>
        <div className="mt-0.5 truncate text-sm text-secondary-foreground">{programme ? c.name : c.category}</div>
      </div>
    </Link>
  );
}
