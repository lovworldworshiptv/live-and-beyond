import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { money } from "@/lib/billing";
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
  const { isAdmin } = useAuth();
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
      {isAdmin && data.data?.percent != null && <DraftStatements onDone={refresh} />}
      {data.data?.statements.length ? <Panel>{data.data.statements.map((s) => <li key={s.id} className="flex flex-wrap items-center gap-3 border-b border-border/60 py-3 last:border-0"><span className="min-w-0 flex-1 basis-52"><span className="block font-medium">{artists.find((a) => a.id === s.artist_id)?.name}</span><span className="text-xs text-muted-foreground">{s.period_start} to {s.period_end} · {s.plays} plays</span></span><span>{money(s.amount_minor, s.currency)}</span><StatusBadge status={s.status === "paid" ? "Paid" : s.status} />{s.status === "draft" && <Button variant="outline" className="h-11" onClick={() => void attempt(() => supabase.from("music_royalty_statements").update({ status: "approved" }).eq("id", s.id), "Statement approved").then(refresh)}>Approve</Button>}{s.status === "approved" && <Button variant="outline" className="h-11" onClick={() => void attempt(() => supabase.from("music_royalty_statements").update({ status: "paid", paid_at: new Date().toISOString() }).eq("id", s.id), "Marked as paid").then(refresh)}>Mark as paid</Button>}</li>)}</Panel> : <Nothing>No statements yet. They are worked out from confirmed subscription income, once the artist share is set and a month has ended.</Nothing>}</div>
  );
}

const lastMonth = () => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)).toISOString().slice(0, 7); };
/** Income confirmed in a finished month, less refunds and fees, shared by paid plays. Nothing is ever sent from here. */
function DraftStatements({ onDone }: { onDone: () => Promise<void> }) {
  const [month, setMonth] = useState(lastMonth), [fees, setFees] = useState<Record<string, string>>({});
  const income = useQuery({ queryKey: ["billing", "income", month], meta: { persist: false }, enabled: /^\d{4}-\d{2}$/.test(month), queryFn: async () => { const { data, error } = await supabase.rpc("billing_month_income", { _month: `${month}-01` }); if (error) throw new Error(error.message); return data; } });
  return (
    <section className="max-w-2xl"><h3 className="font-semibold">Make draft statements</h3><p className="mt-1 text-sm text-muted-foreground">Payments count in the month they were confirmed, including 6-month and yearly plans.</p>
      <div className="mt-3 max-w-xs"><Labelled label="Month"><input type="month" max={lastMonth()} className={field} value={month} onChange={(e) => setMonth(e.target.value)} /></Labelled></div>
      {income.isError ? <p className="mt-3 text-sm">Income didn't load. Try again later.</p> : income.data && !income.data.length ? <p className="mt-3 text-sm text-muted-foreground">No confirmed subscription income that month.</p> : income.data?.map((i) => (
        <form key={i.currency} className="mt-4 flex flex-wrap items-end gap-3" onSubmit={async (e) => { e.preventDefault(); if (await attempt(() => supabase.rpc("billing_draft_statements", { _month: `${month}-01`, _currency: i.currency, _fees: Math.round(Number(fees[i.currency] ?? i.known_fees_minor / 100) * 100) }), "Draft statements made")) await onDone(); }}>
          <p className="min-w-0 flex-1 basis-52 text-sm">{money(i.gross_minor, i.currency)} from {i.payments} payments{i.refunds_minor > 0 && `, ${money(i.refunds_minor, i.currency)} refunded`}</p>
          <div className="w-36"><Labelled label="Payment fees"><input type="number" min={0} step={0.01} required className={field} value={fees[i.currency] ?? String(i.known_fees_minor / 100)} onChange={(e) => setFees((f) => ({ ...f, [i.currency]: e.target.value }))} /></Labelled></div><Button className="h-11">Make drafts</Button></form>))}
    </section>
  );
}
