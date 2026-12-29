import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp } from "lucide-react";
import { toast } from "sonner";
import { notificationTarget } from "@/lib/notification-target";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_MUSIC_HOME, musicHomeQuery, MUSIC_ROWS, newSlide, SLIDE_KINDS, slideArtist, type MusicHome, type MusicSlide } from "@/lib/music-home";
import { BrandLoader } from "@/components/brand-loader";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { area, attempt, Editor, field, Group, Labelled, MusicImage, musicMeta, type Album, type Artist } from "./shared";

export function HomePanel({ artists, albums }: { artists: Artist[]; albums: Album[] }) {
  const client = useQueryClient();
  const saved = useQuery(musicHomeQuery);
  const lists = useQuery({ queryKey: ["admin-music", "playlists"], meta: musicMeta, queryFn: async () => { const { data, error } = await supabase.from("music_playlists").select("*").is("owner_user_id", null).order("sort_order").order("id"); if (error) throw new Error(error.message); return data; } });
  const [d, setD] = useState<MusicHome>(DEFAULT_MUSIC_HOME);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [editing, setEditing] = useState<MusicSlide | null>(null);
  const change = (next: MusicHome) => { setD(next); setDirty(true); };
  // A background refresh must not wipe changes that are still being made.
  useEffect(() => { if (saved.data && !dirty) setD(saved.data); }, [saved.data, dirty]);
  if (saved.isPending) return <BrandLoader variant="section" label="Loading layout" />;
  if (saved.isError) return <div><p>The layout didn't load.</p><Button className="mt-3 h-11" onClick={() => void saved.refetch()}>Try again</Button></div>;
  const choices = (kind: MusicSlide["kind"]) => kind === "album" ? albums.filter((a) => !a.deleted_at).map((a) => ({ id: a.id, slug: a.slug, name: a.title })) : kind === "artist" ? artists.filter((a) => !a.deleted_at).map((a) => ({ id: a.id, slug: a.slug, name: a.name })) : kind === "playlist" ? (lists.data ?? []).filter((p) => !p.deleted_at).map((p) => ({ id: p.id, slug: p.id, name: p.title })) : [];
  const nameOf = (s: MusicSlide) => s.title || slideArtist(choices(s.kind), s.ref)?.name || SLIDE_KINDS[s.kind];
  const move = (i: number, by: number) => { const rows = [...d.rows]; const [r] = rows.splice(i, 1); if (r) rows.splice(i + by, 0, r); change({ ...d, rows }); };
  const moveSlide = (i: number, by: number) => { const slides = [...d.slides]; const [s] = slides.splice(i, 1); if (s) slides.splice(i + by, 0, s); change({ ...d, slides }); };
  const set = (v: Partial<MusicSlide>) => setEditing((s) => s && { ...s, ...v });
  async function keep(s: MusicSlide) {
    if (s.kind === "custom" && !s.title.trim() && !s.image) { toast.error("Add a title or a picture."); return false; }
    if (s.kind === "custom" && !!s.button.trim() !== !!s.link.trim()) { toast.error("A button needs both its words and its link."); return false; }
    if (s.link.trim() && !notificationTarget(s.link)) { toast.error("Use a page such as /music/new, or a full web address."); return false; }
    change({ ...d, slides: d.slides.some((x) => x.id === s.id) ? d.slides.map((x) => (x.id === s.id ? s : x)) : [...d.slides, s] });
    return true;
  }
  return (<>
    <form className="grid max-w-4xl gap-8 lg:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); setBusy(true); if (await attempt(() => supabase.from("cms_settings").upsert({ key: "musicHome", value: d as never }, { onConflict: "key" }), "Music home saved")) { setDirty(false); await client.invalidateQueries({ queryKey: ["music", "home"] }); } setBusy(false); }}>
      <section><h3 className="font-semibold">Banner slides</h3>
        <p className="mt-1 text-xs text-muted-foreground">Shown in this order. Coming soon disappears by itself when LETT Music launches, and unpublished music is skipped.</p>
        <ol className="mt-3">{d.slides.map((s, i) => { const label = nameOf(s); return <li key={s.id} className="border-b border-border/60 py-2 text-sm"><div className="flex items-center gap-1"><span className="w-6 shrink-0 text-muted-foreground">{i + 1}</span><span className="min-w-0 flex-1"><span className="block truncate font-medium">{label}</span><span className="block text-xs text-muted-foreground">{SLIDE_KINDS[s.kind]}</span></span><Switch checked={s.on} aria-label={`Show ${label}`} onCheckedChange={(on) => change({ ...d, slides: d.slides.map((x) => (x.id === s.id ? { ...x, on } : x)) })} /></div>
          <div className="flex items-center justify-end"><Button type="button" variant="ghost" size="icon" className="size-11" disabled={i === 0} aria-label={`Move slide ${label} up`} onClick={() => moveSlide(i, -1)}><ArrowUp /></Button><Button type="button" variant="ghost" size="icon" className="size-11" disabled={i === d.slides.length - 1} aria-label={`Move slide ${label} down`} onClick={() => moveSlide(i, 1)}><ArrowDown /></Button><Button type="button" variant="ghost" className="h-11 px-3" aria-label={`Edit slide ${label}`} onClick={() => setEditing({ ...s, ref: slideArtist(choices(s.kind), s.ref)?.id ?? s.ref })}>Edit</Button><Button type="button" variant="ghost" className="h-11 px-3" aria-label={`Delete slide ${label}`} onClick={() => change({ ...d, slides: d.slides.filter((x) => x.id !== s.id) })}>Delete</Button></div></li>; })}</ol>
        {!d.slides.length && <p className="mt-3 text-sm text-muted-foreground">No slides. The home page starts with its rows.</p>}
        <select aria-label="Add a slide" className={`${field} mt-4`} value="" onChange={(e) => { if (e.target.value) setEditing(newSlide(e.target.value as MusicSlide["kind"])); }}><option value="">Add a slide…</option>{(Object.keys(SLIDE_KINDS) as MusicSlide["kind"][]).filter((k) => k !== "soon" || !d.slides.some((s) => s.kind === "soon")).map((k) => <option key={k} value={k}>{SLIDE_KINDS[k]}</option>)}</select>
      </section>
      <section><h3 className="font-semibold">Rows</h3><p className="mt-1 text-xs text-muted-foreground">Empty rows explain what will appear. Turn off any row to hide it.</p><ol className="mt-3">{d.rows.map((r, i) => { const label = MUSIC_ROWS.find(([k]) => k === r.key)?.[1] ?? r.key; return <li key={r.key} className="flex items-center gap-1 border-b border-border/60 text-sm"><span className="min-w-0 flex-1">{label}</span><Button type="button" variant="ghost" size="icon" className="size-11" disabled={i === 0} aria-label={`Move ${label} up`} onClick={() => move(i, -1)}><ArrowUp /></Button><Button type="button" variant="ghost" size="icon" className="size-11" disabled={i === d.rows.length - 1} aria-label={`Move ${label} down`} onClick={() => move(i, 1)}><ArrowDown /></Button><Switch checked={r.on} aria-label={`Show ${label}`} onCheckedChange={(on) => change({ ...d, rows: d.rows.map((x) => (x.key === r.key ? { ...x, on } : x)) })} /></li>; })}</ol></section>
      <div className="flex flex-wrap items-center gap-3"><Button className="h-11" disabled={busy || !dirty}>Save home page</Button>{dirty && <span role="status" className="text-sm text-secondary-foreground">You have unsaved changes</span>}</div>
    </form>
    {editing && <Editor key={editing.id} title={SLIDE_KINDS[editing.kind]} description="Save the home page afterwards to show this change." onClose={() => setEditing(null)} onSave={() => keep(editing)}>
      {["artist", "album", "playlist"].includes(editing.kind) && <div className="md:col-span-2"><Labelled label="Which one"><select required className={field} value={editing.ref} onChange={(e) => set({ ref: e.target.value })}><option value="">Choose</option>{choices(editing.kind).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Labelled></div>}
      <Labelled label={editing.kind === "custom" ? "Title" : "Title (optional)"}><input maxLength={80} className={field} value={editing.title} onChange={(e) => set({ title: e.target.value })} /></Labelled>
      <div className="md:col-span-2"><Labelled label="Text (optional)"><textarea maxLength={200} className={area} value={editing.text} onChange={(e) => set({ text: e.target.value })} /></Labelled></div>
      {editing.kind !== "soon" && <div className="md:col-span-2"><Group label={editing.kind === "custom" ? "Picture" : "Picture (optional)"}><MusicImage label="Banner picture" folder="music/home" previewAspect="video" value={editing.image} onChange={(image) => set({ image })} /></Group></div>}
      {editing.kind === "custom" && <><Labelled label="Button words"><input maxLength={40} className={field} value={editing.button} onChange={(e) => set({ button: e.target.value })} /></Labelled><Labelled label="Button link" hint="A page such as /music/new, or a full web address"><input maxLength={300} className={field} value={editing.link} onChange={(e) => set({ link: e.target.value })} /></Labelled></>}
    </Editor>}
  </>);
}
