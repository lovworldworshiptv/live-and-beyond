import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Pause, Play } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { FilterChip, LoadFailed, PageIntro, SearchField, StateMessage } from "@/components/page-parts";
import { useRadio } from "@/components/radio-player";
import { fetchRadioStations, type RadioStation } from "@/lib/radio";
import { Button } from "@/components/ui/button";
import { BrandLoader } from "@/components/brand-loader";
import { useViewerProfiles } from "@/lib/viewer-profiles";
import { filterForViewer } from "@/lib/viewer-content";


export const Route = createFileRoute("/radio")({
  head: () => ({
    meta: [
      { title: "Radio Stations — Live Audio on Lettflix" },
      {
        name: "description",
        content:
          "Tune in to live Lettflix radio stations: music, teaching, talk and news, with now-playing metadata and a player that follows you across the site.",
      },
      { property: "og:title", content: "Radio Stations — Live Audio on Lettflix" },
      {
        property: "og:description",
        content: "Live radio on Lettflix — stream stations worldwide with now-playing track info.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RadioPage,
});

function RadioPage() {
  const { active } = useViewerProfiles();
  const kids = active?.kids === true;
  const [stations, setStations] = useState<RadioStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("All");
  const { station: current, playing, toggle } = useRadio();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    fetchRadioStations()
      .then((items) => { if (!cancelled) setStations(filterForViewer(items, kids)); })
      .catch(() => { if (!cancelled) setFailed(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [kids]);

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(stations.map((s) => s.category).filter(Boolean) as string[]))],
    [stations],
  );

  const filtered = useMemo(
    () =>
      stations.filter(
        (s) =>
          (category === "All" || s.category === category) &&
          (!q.trim() || `${s.name} ${s.tagline ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())),
      ),
    [stations, category, q],
  );

  function onPlay(s: RadioStation) {
    toggle(s);
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <SiteHeader />

      <main className="page-shell page-top flex-1">
        <PageIntro title="Live radio" description="Start a station and it keeps playing while you browse Lettflix.">
          <SearchField value={q} onChange={setQ} label="Search stations" />
        </PageIntro>
        {categories.length > 2 && (
          <div role="group" aria-label="Station categories" className="mt-6 flex gap-2 overflow-x-auto scrollbar-none py-1">
            {categories.map((c) => <FilterChip key={c} selected={category === c} onClick={() => setCategory(c)}>{c}</FilterChip>)}
          </div>
        )}
        {failed ? <LoadFailed what="Radio stations" /> : loading ? (
          <BrandLoader variant="section" label="Finding stations" />
        ) : !filtered.length ? (
          <StateMessage
            role="status"
            title={q || category !== "All" ? "No stations match that search" : "No radio stations on air right now"}
            description={q || category !== "All" ? "Try another name or category." : "Live TV channels are still broadcasting."}
            action={q || category !== "All"
              ? <Button className="h-11" onClick={() => { setQ(""); setCategory("All"); }}>Clear filters</Button>
              : <Button asChild className="h-11"><Link to="/channels">Browse channels</Link></Button>}
          />
        ) : (
          <div className="grid-square mt-8">
            {filtered.map((s) => {
              const isCurrent = current?.channelId === s.channelId;
              const isPlaying = isCurrent && playing;
              return (
                <article key={s.channelId} className="group min-w-0">
                  <div className="art-frame aspect-square rounded-md">
                    <img src={s.logoUrl || "/icon-512.png"} alt="" className={s.logoUrl ? "size-full object-contain" : "size-full object-contain p-8"} draggable={false} />
                    <Button
                      onClick={() => onPlay(s)}
                      disabled={!s.streamUrl}
                      aria-label={isPlaying ? `Pause ${s.name}` : `Play ${s.name}`}
                      className={`absolute bottom-3 right-3 size-12 rounded-full p-0 ${isPlaying ? "" : "bg-foreground text-background hover:bg-secondary-foreground"}`}
                    >
                      {isPlaying ? <Pause className="!size-5 fill-current" /> : <Play className="!size-5 fill-current" />}
                    </Button>
                  </div>
                  <h2 className="mt-3 truncate font-sans text-base font-semibold">{s.name}</h2>
                  <p className="mt-0.5 truncate text-sm text-secondary-foreground">
                    {s.nowPlayingTitle
                      ? `${s.nowPlayingTitle}${s.nowPlayingArtist ? `, ${s.nowPlayingArtist}` : ""}`
                      : s.tagline || s.stationMessage || s.category || "On air"}
                  </p>
                  <Link
                    to="/channels/$channelId"
                    params={{ channelId: s.slug }}
                    className="inline-flex h-11 items-center text-sm font-medium text-muted-foreground transition-colors duration-200 hover:text-foreground"
                  >
                    Visit channel
                  </Link>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
