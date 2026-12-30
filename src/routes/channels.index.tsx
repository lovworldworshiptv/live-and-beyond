import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { TrendingUp, Clock, Flame } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { SponsorBanner } from "@/components/sponsor-banner";
import { CardSkeletons, FilterChip, LoadFailed, PageIntro, SearchField, StateMessage } from "@/components/page-parts";
import { ChannelCard } from "@/components/channel-card";
import {
  genres,
  channelLanguages,
  channelCountries,
  channelSorts,
  type ChannelSortId,
} from "@/lib/catalog";
import { Button } from "@/components/ui/button";
import { useCmsChannels } from "@/lib/cms-catalog";

export const Route = createFileRoute("/channels/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Live Channels — Lettflix" },
      { name: "description", content: "Browse every live channel on Lettflix — faith, news, sports, music, podcasts and radio. Tune in from anywhere, 24/7." },
      { property: "og:title", content: "Live Channels — Lettflix" },
      { property: "og:description", content: "Discover published Lettflix channels and see what is live now." },
    ],
  }),
  component: ChannelsPage,
});


function ChannelsPage() {
  const { channels, loading, error } = useCmsChannels();
  const [genre, setGenre] = useState("All");
  const [language, setLanguage] = useState("All");
  const [country, setCountry] = useState("All");
  const [sort, setSort] = useState<ChannelSortId>("popularity");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const list = channels.filter(
      (c) =>
        (genre === "All" || c.category === genre) &&
        (language === "All" || c.language === language) &&
        (country === "All" || c.country === country) &&
        (query === "" || c.name.toLowerCase().includes(query.toLowerCase()))
    );
    if (sort === "popularity") return [...list].sort((a, b) => b.popularity - a.popularity);
    if (sort === "trending")
      return [...list].sort(
        (a, b) => Number(b.trending ?? false) - Number(a.trending ?? false) || b.popularity - a.popularity
      );
    return [...list].sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1));
  }, [channels, genre, language, country, sort, query]);

  const sortIcon = (id: ChannelSortId) =>
    id === "popularity" ? Flame : id === "trending" ? TrendingUp : Clock;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />

      <section className="page-shell page-top">
        <PageIntro
          title="Channels"
          description={loading ? "Live TV, sport, news and worship from across the network." : `${channels.filter((c) => c.isLive).length} live now, ${channels.length} channels in total.`}
        >
          <SearchField value={query} onChange={setQuery} label="Search channels" />
        </PageIntro>

          {/* Filters */}
          <div className="mt-7 min-w-0 space-y-2">
            <div className="flex min-w-0 items-center">
              <div role="group" aria-label="Channel categories" className="cta-row flex min-w-0 flex-1 snap-x snap-proximity items-center gap-2 overflow-x-auto overscroll-x-contain scrollbar-none py-1 lg:flex-wrap lg:overflow-visible">
              {genres.map((g) => (
                <FilterChip key={g} selected={genre === g} onClick={() => setGenre(g)}>{g}</FilterChip>
              ))}
              </div>
            </div>

            <div role="group" aria-label="Channel language, country and sorting" className="flex min-w-0 items-center gap-4 overflow-x-auto overscroll-x-contain scrollbar-none py-1 lg:flex-wrap lg:gap-5">
              <SelectPill label="Language" value={language} onChange={setLanguage} options={channelLanguages} />
              <SelectPill label="Country" value={country} onChange={setCountry} options={channelCountries} />

              <div role="group" aria-label="Sort channels" className="flex shrink-0 items-center gap-1 lg:ml-auto">
                {channelSorts.map((s) => {
                  const Icon = sortIcon(s.id);
                  const active = sort === s.id;
                  return (
                    <Button variant="ghost"
                      key={s.id}
                      aria-pressed={active}
                      onClick={() => setSort(s.id)}
                      className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors duration-200 ${
                        active
                          ? "bg-elevated text-foreground"
                          : "text-muted-foreground hover:bg-surface hover:text-foreground"
                      }`}
                    >
                      <Icon className="size-3.5" /> {s.label}
                    </Button>
                  );
                })}
              </div>
            </div>
          </div>
      </section>

      <section className="page-shell mt-8" aria-label="Channels">
        {error ? <LoadFailed what="Channels" /> : loading ? (
          <div role="status" aria-label="Loading channels" className="grid-wide"><CardSkeletons shape="wide" count={8} /></div>
        ) : filtered.length === 0 ? (
          <StateMessage role="status" title="No channels match those filters" description="Try another category, or clear the filters to see every channel." action={<Button className="h-11" onClick={() => { setGenre("All"); setCountry("All"); setLanguage("All"); setQuery(""); }}>Clear filters</Button>} />
        ) : (
          <>
            <p role="status" className="mb-4 text-sm text-muted-foreground">Showing {filtered.length} channel{filtered.length === 1 ? "" : "s"}</p>
            <div className="grid-wide items-stretch">
              {filtered.map((c) => (
                <ChannelCard key={c.id} c={c} />
              ))}
            </div>
          </>
        )}
      </section>

      {/* SPONSORS / ADS */}
      <SponsorBanner placement="channels" className="page-shell section-gap" />


      <SiteFooter />
    </div>
  );
}

function SelectPill({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
}) {
  return (
    <label className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-sm text-muted-foreground">
      <span>{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 min-w-28 rounded-md bg-surface pl-3 pr-8 text-sm text-foreground"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}
