import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Team } from "@/components/music/artist-admin";
import { MusicNumbers } from "./numbers";
import { attempt, field, Labelled, musicMeta, Nothing, Panel, StatusBadge, type Artist } from "./shared";

export function InsightsPanel({ artists }: { artists: Artist[] }) {
  const [artistId, setArtistId] = useState("");
  return <div className="space-y-6"><div className="max-w-xs"><Labelled label="Artist"><select className={field} value={artistId} onChange={(e) => setArtistId(e.target.value)}><option value="">All artists</option>{artists.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Labelled></div><MusicNumbers artistId={artistId || null} />{artistId && <section><h3 className="mb-3 font-semibold">Who manages this page</h3><Team key={artistId} artistId={artistId} /></section>}</div>;
}

export function RoyaltiesPanel({ artists }: { artists: Artist[] }) {
  const client = useQueryClient();
  const [share, setShare] = useState<string | null>(null);
  const data = useQuery({ queryKey: ["admin-music", "royalties"], meta: musicMeta, queryFn: async () => {
    const [setting, statements] = await Promise.all([supabase.from("cms_settings").select("value").eq("key", "musicRoyalties").maybeSingle(), supabase.from("music_royalty_statements").select("*").order("period_start", { ascending: false }).limit(200)]);
    if (setting.error || statements.error) throw new Error("royalties");
    return { percent: (setting.data?.value as { percent?: number } | undefined)?.percent ?? null, statements: statements.data };
  } });
  const refresh = () => client.invalidateQueries({ queryKey: ["admin-music", "royalties"] });
  if (data.isError) return <div><p>Royalties didn't load.</p><Button className="mt-3 h-11" onClick={() => void data.refetch()}>Try again</Button></div>;
  return (
    <div className="space-y-6"><form className="flex max-w-md items-end gap-3" onSubmit={async (e) => { e.preventDefault(); if (await attempt(() => supabase.from("cms_settings").upsert({ key: "musicRoyalties", value: { percent: Number(share) } }, { onConflict: "key" }), "Artist share saved")) { setShare(null); await refresh(); } }}>
      <div className="flex-1"><Labelled label="Artist share (%)" hint={data.data?.percent == null ? "Not set. Statements can't be made until you choose this." : undefined}><input type="number" min={0} max={100} step={0.01} required className={field} value={share ?? data.data?.percent ?? ""} onChange={(e) => setShare(e.target.value)} /></Labelled></div><Button className="h-11" disabled={share === null || share === ""}>Save</Button></form>
      {data.data?.statements.length ? <Panel>{data.data.statements.map((s) => <li key={s.id} className="flex flex-wrap items-center gap-3 border-b border-border/60 py-3 last:border-0"><span className="min-w-0 flex-1 basis-52"><span className="block font-medium">{artists.find((a) => a.id === s.artist_id)?.name}</span><span className="text-xs text-muted-foreground">{s.period_start} to {s.period_end} · {s.plays} plays</span></span><span>{(s.amount_minor / 100).toFixed(2)} {s.currency}</span><StatusBadge status={s.status === "paid" ? "Paid" : s.status} />{s.status === "approved" && <Button variant="outline" className="h-11" onClick={() => void attempt(() => supabase.from("music_royalty_statements").update({ status: "paid", paid_at: new Date().toISOString() }).eq("id", s.id), "Marked as paid").then(refresh)}>Mark as paid</Button>}</li>)}</Panel> : <Nothing>No statements yet. They are worked out from confirmed subscription income, which starts with the billing phase.</Nothing>}</div>
  );
}
