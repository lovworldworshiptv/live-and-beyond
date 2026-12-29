import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_MUSIC_HOME, musicHomeQuery, MUSIC_ROWS, type MusicHome } from "@/lib/music-home";
import { BrandLoader } from "@/components/brand-loader";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { area, attempt, field, Group, Labelled, MusicImage, musicMeta, type Album, type Artist } from "./shared";

export function HomePanel({ artists, albums }: { artists: Artist[]; albums: Album[] }) {
  const client = useQueryClient();
  const saved = useQuery(musicHomeQuery);
  const lists = useQuery({ queryKey: ["admin-music", "playlists"], meta: musicMeta, queryFn: async () => { const { data, error } = await supabase.from("music_playlists").select("*").is("owner_user_id", null).order("sort_order").order("id"); if (error) throw new Error(error.message); return data; } });
  const [d, setD] = useState<MusicHome>(DEFAULT_MUSIC_HOME);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (saved.data) setD(saved.data); }, [saved.data]);
  if (saved.isPending) return <BrandLoader variant="section" label="Loading layout" />;
  if (saved.isError) return <div><p>The layout didn't load.</p><Button className="mt-3 h-11" onClick={() => void saved.refetch()}>Try again</Button></div>;
  const banner = (v: Partial<MusicHome["banner"]>) => setD({ ...d, banner: { ...d.banner, ...v } });
  const options = d.banner.kind === "album" ? albums.filter((a) => !a.deleted_at).map((a) => [a.id, a.title]) : d.banner.kind === "artist" ? artists.filter((a) => !a.deleted_at).map((a) => [a.id, a.name]) : d.banner.kind === "playlist" ? (lists.data ?? []).filter((p) => !p.deleted_at).map((p) => [p.id, p.title]) : [];
  const move = (i: number, by: number) => { const rows = [...d.rows]; const [r] = rows.splice(i, 1); if (r) rows.splice(i + by, 0, r); setD({ ...d, rows }); };
  return (
    <form className="grid max-w-4xl gap-8 lg:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); setBusy(true); if (await attempt(() => supabase.from("cms_settings").upsert({ key: "musicHome", value: d as never }, { onConflict: "key" }), "Music home saved")) await client.invalidateQueries({ queryKey: ["music", "home"] }); setBusy(false); }}>
      <section className="space-y-4"><h3 className="font-semibold">Banner</h3>
        <p className="text-xs text-muted-foreground">Slides include published Sister Wisdom and Protek artist cards, plus Coming soon while LETT Music is hidden. A selected item appears first.</p>
        <Labelled label="Show"><select className={field} value={d.banner.kind} onChange={(e) => banner({ kind: e.target.value as MusicHome["banner"]["kind"], id: "" })}><option value="auto">Artist and promo slides</option><option value="album">An album</option><option value="artist">An artist</option><option value="playlist">A playlist</option><option value="none">No banner</option></select></Labelled>
        {options.length > 0 && <Labelled label="Which one"><select required className={field} value={d.banner.id} onChange={(e) => banner({ id: e.target.value })}><option value="">Choose</option>{options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></Labelled>}
        {d.banner.kind !== "none" && <><Labelled label="Title (optional)"><input maxLength={80} className={field} value={d.banner.title} onChange={(e) => banner({ title: e.target.value })} /></Labelled><Labelled label="Text (optional)"><textarea maxLength={200} className={area} value={d.banner.text} onChange={(e) => banner({ text: e.target.value })} /></Labelled><Group label="Picture (optional)"><MusicImage label="Banner picture" folder="music/home" value={d.banner.image} onChange={(image) => banner({ image })} /></Group></>}
      </section>
      <section><h3 className="font-semibold">Rows</h3><p className="mt-1 text-xs text-muted-foreground">Empty rows explain what will appear. Turn off any row to hide it.</p><ol className="mt-3">{d.rows.map((r, i) => { const label = MUSIC_ROWS.find(([k]) => k === r.key)?.[1] ?? r.key; return <li key={r.key} className="flex items-center gap-1 border-b border-border/60 text-sm"><span className="min-w-0 flex-1">{label}</span><Button type="button" variant="ghost" size="icon" className="size-11" disabled={i === 0} aria-label={`Move ${label} up`} onClick={() => move(i, -1)}><ArrowUp /></Button><Button type="button" variant="ghost" size="icon" className="size-11" disabled={i === d.rows.length - 1} aria-label={`Move ${label} down`} onClick={() => move(i, 1)}><ArrowDown /></Button><Switch checked={r.on} aria-label={`Show ${label}`} onCheckedChange={(on) => setD({ ...d, rows: d.rows.map((x) => (x.key === r.key ? { ...x, on } : x)) })} /></li>; })}</ol></section>
      <Button className="h-11 lg:justify-self-start" disabled={busy}>Save layout</Button>
    </form>
  );
}
