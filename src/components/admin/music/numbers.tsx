import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { countryName } from "@/lib/country-codes";
import { FilterChip } from "@/components/page-parts";
import { BrandLoader } from "@/components/brand-loader";
import { Button } from "@/components/ui/button";
import { musicMeta } from "./shared";

type Entry = { name: string; plays: number };
type Numbers = { plays: number; listeners: number; followers: number; songs: Entry[]; countries: Entry[]; sources: Entry[] };
const SOURCES: Record<string, string> = { artist: "Artist page", album: "Album", playlist: "Playlist", search: "Search", library: "Library", autoplay: "Autoplay", other: "Other" };

/** Server totals only: nobody's name, and no small countries. */
export function MusicNumbers({ artistId }: { artistId: string | null }) {
  const [days, setDays] = useState<number | null>(28);
  const query = useQuery({ queryKey: ["admin-music", "numbers", artistId, days], meta: musicMeta, queryFn: async () => {
    const { data, error } = await supabase.rpc("music_numbers", { _artist_id: artistId as string, _days: days as number });
    if (error) throw new Error(error.message);
    return data as unknown as Numbers;
  } });
  const n = query.data;
  const table = (title: string, rows: Entry[], name: (v: string) => string, empty: string) => <section className="min-w-0"><h3 className="mb-2 text-sm font-semibold">{title}</h3>{rows.length ? <ol>{rows.map((r) => <li key={r.name} className="flex min-h-10 items-center justify-between gap-3 border-b border-border/60 text-sm"><span className="truncate">{name(r.name)}</span><span className="tabular-nums text-secondary-foreground">{r.plays}</span></li>)}</ol> : <p className="text-sm text-muted-foreground">{empty}</p>}</section>;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">{([[7, "7 days"], [28, "28 days"], [null, "All time"]] as const).map(([v, label]) => <FilterChip key={label} selected={days === v} onClick={() => setDays(v)}>{label}</FilterChip>)}</div>
      {query.isPending ? <BrandLoader variant="section" label="Loading numbers" /> : query.isError || !n ? <div><p>The numbers didn't load.</p><Button variant="outline" className="mt-3 h-11" onClick={() => void query.refetch()}>Try again</Button></div> : <>
        <dl className="grid grid-cols-3 gap-4">{[["Plays", n.plays], ["Listeners", n.listeners], ["Followers", n.followers]].map(([label, value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="type-display tabular-nums">{Number(value).toLocaleString()}</dd></div>)}</dl>
        <div className="grid gap-8 md:grid-cols-3">{table("Top songs", n.songs, (v) => v, "No plays in this period.")}{table("Countries", n.countries, countryName, "A country appears once it has 5 listeners.")}{table("Where plays come from", n.sources, (v) => SOURCES[v] ?? v, "No plays in this period.")}</div>
        <p className="text-xs text-muted-foreground">A play counts after 30 seconds of a full song. Previews never count.</p></>}
    </div>
  );
}
