import { PpvEvents } from "@/components/ppv-events";
import { PPV_CATEGORY } from "@/lib/ppv-discovery";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { FilterChip, LoadFailed, PageIntro, SearchField, StateMessage } from "@/components/page-parts";
import { RemindButton } from "@/components/remind-button";
import { Button } from "@/components/ui/button";
import { useCmsChannels } from "@/lib/cms-catalog";

export const Route = createFileRoute("/guide")({
  head: () => ({ meta: [
    { title: "Programme Guide — Lettflix" },
    { name: "description", content: "Browse published programmes by channel, see what is on now and save upcoming programmes." },
    { property: "og:title", content: "Programme Guide — Lettflix" },
    { property: "og:description", content: "Current and upcoming programmes from Lettflix channels." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: GuidePage,
});

function GuidePage() {
  const { channels, loading, error } = useCmsChannels();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [view, setView] = useState<"now" | "next" | "all">("now");
  const filtered = channels.filter((c) => (category === "All" || c.category === category) && c.name.toLowerCase().includes(query.trim().toLowerCase()));
  const now = Date.now();
  return <div className="min-h-screen bg-background text-foreground">
    <SiteHeader />
    <main className="page-shell page-top">
      <PageIntro title="Programme guide" description="Times are shown in your local time.">
        <SearchField value={query} onChange={setQuery} label="Search channels or events" />
      </PageIntro>
      <div className="mt-6">
        <div role="group" aria-label="Programme view" className="grid grid-cols-3 gap-1 rounded-md bg-surface p-1 sm:inline-grid">
          {([["now", "On now"], ["next", "Up next"], ["all", "Full schedule"]] as const).map(([id, label]) => <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)} className={`h-11 whitespace-nowrap rounded-sm px-3 text-sm font-medium transition-colors duration-200 sm:px-5 ${view === id ? "bg-foreground text-background" : "text-secondary-foreground hover:text-foreground"}`}>{label}</button>)}
        </div>
      </div>
      <div role="group" aria-label="Channel categories" className="mt-3 flex gap-2 overflow-x-auto scrollbar-none py-1">
        {["All", PPV_CATEGORY, ...new Set(channels.map((c) => c.category).filter((value) => Boolean(value) && value !== PPV_CATEGORY))].map((g) => <FilterChip key={g} selected={category === g} onClick={() => setCategory(g)}>{g}</FilterChip>)}
      </div>
      {error && <LoadFailed what="The guide" />}
      {loading && <div role="status" aria-label="Loading programmes" className="mt-8 space-y-4">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton-block h-20 rounded-md" />)}</div>}
      {category !== PPV_CATEGORY && !loading && !error && !filtered.length && <StateMessage role="status" title="No channels match those filters" description="Try another name or category." action={<Button className="h-11" onClick={() => { setQuery(""); setCategory("All"); }}>Clear filters</Button>} />}
      {(category === "All" || category === PPV_CATEGORY) && <PpvEvents query={query} showEmpty={category === PPV_CATEGORY} />}
      <div className="mt-6 divide-y divide-border">
        {filtered.map((c) => {
          const upcoming = c.schedule.filter((s) => new Date(s.time).getTime() > now);
          const slots = view === "now" ? c.schedule.filter((s) => new Date(s.time).getTime() <= now && !!s.endsAt && new Date(s.endsAt).getTime() > now) : view === "next" ? upcoming.slice(0, 1) : c.schedule.filter((s) => !!s.endsAt && new Date(s.endsAt).getTime() > now);
          return <section key={c.id} className="grid gap-3 py-5 md:grid-cols-[16rem_minmax(0,1fr)] md:gap-8 lg:grid-cols-[20rem_minmax(0,1fr)]">
            <Link to="/channels/$channelId" params={{ channelId: c.id }} className="flex min-w-0 items-center gap-3 self-start">
              {c.logoImg && <img src={c.logoImg} alt="" className="size-14 shrink-0 rounded-md bg-surface object-contain" />}
              <div className="min-w-0"><h2 className="truncate font-sans text-base font-semibold">{c.name}</h2><p className="mt-0.5 truncate text-sm text-muted-foreground">{c.isLive ? <span className="font-medium text-live-bright">Live</span> : "Off air"}, {c.category}</p></div>
            </Link>
            <div className="min-w-0 space-y-3">
              {!slots.length && <div className="flex min-h-14 items-center justify-between gap-3"><p className="text-sm text-muted-foreground">{view === "now" ? "Nothing listed right now" : "Nothing coming up yet"}</p><Button asChild variant="secondary" className="h-11 shrink-0"><Link to="/channels/$channelId" params={{ channelId: c.id }}>Open channel</Link></Button></div>}
              {slots.map((s) => <div key={`${s.time}-${s.title}`} className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <div className="min-w-0"><h3 className="break-words font-sans text-base font-semibold">{s.title}</h3><p className="mt-0.5 text-sm text-muted-foreground">{new Date(s.time).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}{s.endsAt ? ` – ${new Date(s.endsAt).toLocaleTimeString([], {hour: "2-digit", minute: "2-digit"})}` : ""}, {s.kind}</p></div>
                {new Date(s.time).getTime() > now ? <RemindButton channelId={c.id} time={s.time} title={s.title} variant="icon" /> : <Button asChild className="h-11"><Link to="/channels/$channelId" params={{ channelId: c.id }}>Watch</Link></Button>}
              </div>)}
            </div>
          </section>;
        })}
      </div>
    </main>
    <SiteFooter />
  </div>;
}
