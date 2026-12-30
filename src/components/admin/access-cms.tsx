import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { BrandLoader } from "@/components/brand-loader";
import { attempt, ConfirmDialog, field, type Confirmation } from "@/components/admin/music/shared";
import { resolveVideoSource } from "@/lib/video-source";

type Item = { key: string; id: string; kind: "channel" | "title" | "radio"; group: string; name: string; access: string; hidden: boolean; note?: string };
const GROUPS: Record<string, string> = { movie: "Movies", series: "Series", podcast: "Podcasts", documentary: "Documentaries", music: "Music videos" };

async function loadItems(): Promise<Item[]> {
  const [channels, titles, radio, aired] = await Promise.all([
    supabase.from("cms_channels").select("id, name, access, tv_source, is_published").is("deleted_at", null).order("name").order("id").limit(1000),
    supabase.from("cms_titles").select("id, title, kind, access, stream_url, is_published").is("deleted_at", null).order("title").order("id").limit(1000),
    supabase.from("radio_settings").select("channel_id, access, is_enabled, cms_channels!inner(name)").eq("is_enabled", true).limit(1000),
    supabase.from("media_assets").select("title_id").not("title_id", "is", null).limit(1000),
  ]);
  const failed = channels.error ?? titles.error ?? radio.error ?? aired.error;
  if (failed || !channels.data || !titles.data || !radio.data) throw new Error(failed?.message ?? "content");
  const onAir = new Set(aired.data?.map((a) => a.title_id));
  return [
    ...channels.data.map((c): Item => ({ key: `channel-${c.id}`, id: c.id, kind: "channel", group: "Channels", name: c.name, access: c.access, hidden: !c.is_published, ...(c.tv_source === "playout" ? { note: "Automated channels can only be Free for now." } : {}) })),
    ...titles.data.map((t): Item => ({ key: `title-${t.id}`, id: t.id, kind: "title", group: GROUPS[t.kind] ?? "Other videos", name: t.title, access: t.access, hidden: !t.is_published,
      ...(resolveVideoSource(t.stream_url).type === "youtube" ? { note: "Also free on YouTube, so Premium can't fully lock it." } : onAir.has(t.id) ? { note: "Also in a channel's playlist, where it can be watched when that channel is Free." } : {}) })),
    ...radio.data.map((r): Item => ({ key: `radio-${r.channel_id}`, id: r.channel_id, kind: "radio", group: "Live radio", name: r.cms_channels.name, access: r.access, hidden: false })),
  ];
}

/** Admin → Free & Premium: one list of everything on Lettflix. Songs are set in LETT Music Admin. */
export function AccessCms() {
  const client = useQueryClient();
  const data = useQuery({ queryKey: ["admin", "access"], meta: { persist: false }, queryFn: loadItems });
  const [search, setSearch] = useState(""), [group, setGroup] = useState(""), [access, setAccess] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  const items = useMemo(() => data.data ?? [], [data.data]);
  const shown = items.filter((i) => (!group || i.group === group) && (!access || i.access === access) && i.name.toLowerCase().includes(search.trim().toLowerCase()));
  if (data.isPending) return <BrandLoader variant="section" label="Loading content" />;
  if (data.isError) return <div className="rounded-xl border border-border p-8 text-center"><p>Your content didn't load.</p><Button className="mt-4 h-11" onClick={() => void data.refetch()}>Try again</Button></div>;
  const change = (next: "free" | "premium") => {
    const list = items.filter((i) => picked.has(i.key) && i.access !== next);
    const word = next === "free" ? "Free" : "Premium";
    setConfirm({ title: list.length ? `Make ${list.length} ${list.length === 1 ? "item" : "items"} ${word}?` : `These are already ${word}`, body: list.length ? `${list.slice(0, 6).map((i) => i.name).join(", ")}${list.length > 6 ? ` and ${list.length - 6} more` : ""}.${next === "premium" ? " Premium channels lock straight away; everything else locks once paid plans are open." : ""}` : "Nothing will change.", action: list.length ? `Make ${word}` : "Close",
      run: async () => {
        for (const kind of ["channel", "title", "radio"] as const) {
          const ids = list.filter((i) => i.kind === kind).map((i) => i.id);
          if (ids.length && !(await attempt(() => supabase.rpc("set_content_access", { _kind: kind, _ids: ids, _access: next }), `${ids.length} saved as ${word}`))) break;
        }
        setPicked(new Set()); await client.invalidateQueries();
      } });
  };
  const all = shown.length > 0 && shown.every((i) => picked.has(i.key));
  return (
    <div className="space-y-5">
      <div><h2 className="text-lg font-semibold">Free &amp; Premium</h2><p className="text-sm text-muted-foreground">Choose what everyone can watch free. Songs are set in LETT Music Admin.</p></div>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_10rem]"><input type="search" aria-label="Search content" placeholder="Search by name" className={field} value={search} onChange={(e) => setSearch(e.target.value)} />
        <select aria-label="Type" className={field} value={group} onChange={(e) => setGroup(e.target.value)}><option value="">All types</option>{[...new Set(items.map((i) => i.group))].map((g) => <option key={g}>{g}</option>)}</select>
        <select aria-label="Access" className={field} value={access} onChange={(e) => setAccess(e.target.value)}><option value="">Free and Premium</option><option value="free">Free</option><option value="premium">Premium</option></select></div>
      <div className="flex min-h-11 flex-wrap items-center gap-3"><label className="flex min-h-11 items-center gap-3 text-sm"><Checkbox checked={all} onCheckedChange={(on) => setPicked((now) => { const next = new Set(now); for (const i of shown) if (on === true) next.add(i.key); else next.delete(i.key); return next; })} />Select all {shown.length} shown</label>
        {picked.size > 0 && <><span className="text-sm text-muted-foreground">{picked.size} selected</span><Button className="h-11" onClick={() => change("free")}>Make Free</Button><Button variant="secondary" className="h-11" onClick={() => change("premium")}>Make Premium</Button></>}</div>
      {!shown.length ? <p className="text-sm text-muted-foreground">Nothing matches.</p> : <ul className="divide-y divide-border">{shown.map((i) => (
        <li key={i.key}><label className="flex min-h-14 cursor-pointer items-center gap-3 py-2"><Checkbox checked={picked.has(i.key)} onCheckedChange={(on) => setPicked((now) => { const next = new Set(now); if (on === true) next.add(i.key); else next.delete(i.key); return next; })} />
          <span className="min-w-0 flex-1"><span className="block break-words font-medium">{i.name}</span><span className="block text-xs text-muted-foreground">{i.group}{i.hidden && ", not published"}{i.note && `. ${i.note}`}</span></span><span className={`shrink-0 text-sm ${i.access === "premium" ? "font-semibold" : "text-muted-foreground"}`}>{i.access === "premium" ? "Premium" : "Free"}</span></label></li>))}</ul>}
      <ConfirmDialog value={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}
