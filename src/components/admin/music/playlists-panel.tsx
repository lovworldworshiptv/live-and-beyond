import { useDeferredValue, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { BrandLoader } from "@/components/brand-loader";
import { MediaPicker } from "@/components/media-picker";
import { Button } from "@/components/ui/button";
import { area, attempt, changedFields, ConfirmDialog, Cover, Editor, field, Group, Labelled, musicMeta, MusicRow, Nothing, Panel, RowButton, StatusBadge, useCanPublish, type Confirmation, type Playlist } from "./shared";

type Song = { id: string; title: string };
type Draft = Partial<Playlist> & { songs: Song[]; before: string[] };

export function PlaylistsPanel() {
  const client = useQueryClient();
  const canPublish = useCanPublish();
  const [editing, setEditing] = useState<Draft | null>(null);
  const [confirming, setConfirming] = useState<Confirmation | null>(null);
  const [search, setSearch] = useState("");
  const term = useDeferredValue(search.trim());
  const lists = useQuery({
    queryKey: ["admin-music", "playlists"], meta: musicMeta,
    queryFn: async () => { const { data, error } = await supabase.from("music_playlists").select("*").is("owner_user_id", null).order("sort_order").order("id"); if (error) throw new Error(error.message); return data; },
  });
  const found = useQuery({
    queryKey: ["admin-music", "playlist-search", term], meta: musicMeta, enabled: !!editing && term.length > 1,
    queryFn: async () => { const { data, error } = await supabase.from("music_tracks").select("id, title").is("deleted_at", null).ilike("title", `%${term.replace(/[%_\\]/g, "\\$&")}%`).order("title").order("id").limit(20); if (error) throw new Error(error.message); return data; },
  });
  const refresh = () => client.invalidateQueries({ queryKey: ["admin-music", "playlists"] });
  const update = async (id: string, values: Partial<Playlist>, done: string) => { if (await attempt(() => supabase.from("music_playlists").update(values).eq("id", id), done)) await refresh(); };
  const set = (values: Partial<Draft>) => setEditing((d) => d && { ...d, ...values });
  const move = (from: number, by: number) => { if (!editing) return; const songs = [...editing.songs]; const [song] = songs.splice(from, 1); if (song) songs.splice(from + by, 0, song); set({ songs }); };

  async function open(p: Playlist) {
    const { data, error } = await supabase.from("music_playlist_tracks").select("track_id, music_tracks(title)").eq("playlist_id", p.id).order("position");
    if (error) { toast.error("Couldn't open this playlist. Try again."); return; }
    setSearch("");
    setEditing({ ...p, songs: data.map((r) => ({ id: r.track_id, title: r.music_tracks?.title ?? "Song" })), before: data.map((r) => r.track_id) });
  }
  async function save(d: Draft) {
    const title = d.title?.trim() ?? "";
    if (!title) { toast.error("Give the playlist a title."); return false; }
    const values = { title, description: d.description?.trim() || null, cover_url: d.cover_url || null };
    if (d.id && d.is_published && !canPublish) {
      const live = lists.data?.find((p) => p.id === d.id);
      const proposed = changedFields({ ...live, songs: d.before }, { ...values, songs: d.songs.map((s) => s.id) });
      if (!Object.keys(proposed).length) { toast.error("Nothing has changed."); return false; }
      return attempt(async () => {
        const { data } = await supabase.auth.getUser();
        if (!data.user) return { error: { message: "Sign in again, then retry." } };
        return supabase.from("music_playlist_revisions").insert({ playlist_id: d.id!, proposed: { ...proposed, ...(proposed["songs"] ? { songs: d.songs.map((s) => ({ id: s.id })) } : {}) } as never, submitted_by: data.user.id });
      }, "Change sent for approval");
    }
    const ok = await attempt(async () => {
      const saved = d.id ? await supabase.from("music_playlists").update(values).eq("id", d.id).select("id").single() : await supabase.from("music_playlists").insert({ ...values, sort_order: (lists.data?.length ?? 0) + 1 }).select("id").single();
      if (saved.error) return saved;
      const id = saved.data.id;
      set({ id });
      const gone = d.before.filter((t) => !d.songs.some((s) => s.id === t));
      if (gone.length) { const removed = await supabase.from("music_playlist_tracks").delete().eq("playlist_id", id).in("track_id", gone); if (removed.error) return removed; }
      return d.songs.length ? supabase.from("music_playlist_tracks").upsert(d.songs.map((s, position) => ({ playlist_id: id, track_id: s.id, position }))) : { error: null };
    }, `${title} saved`);
    if (ok) await refresh();
    return ok;
  }

  if (lists.isPending) return <BrandLoader variant="section" label="Loading playlists" />;
  if (lists.isError) return <div className="text-center"><p>Playlists could not be loaded.</p><Button className="mt-3 h-11" onClick={() => void lists.refetch()}>Try again</Button></div>;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">Lettflix playlists. Listeners' own playlists stay private to them.</p><Button className="h-11" onClick={() => { setSearch(""); setEditing({ songs: [], before: [] }); }}><Plus />New playlist</Button></div>
      {lists.data.length ? <Panel>{lists.data.map((p) => (
        <MusicRow key={p.id} art={<Cover url={p.cover_url} />} title={p.title} detail={p.description ?? "No description"} badge={<StatusBadge status={p.deleted_at ? "removed" : p.is_published ? "approved" : "draft"} />}>
          {p.deleted_at ? canPublish && <RowButton aria-label={`Restore ${p.title}`} onClick={() => void update(p.id, { deleted_at: null }, `${p.title} restored`)}>Restore</RowButton> : <>
            <RowButton aria-label={`Edit ${p.title}`} onClick={() => void open(p)}>{!canPublish && p.is_published ? "Propose change" : "Edit"}</RowButton>
            {canPublish && <><RowButton aria-label={`${p.is_published ? "Hide" : "Publish"} ${p.title}`} onClick={() => void update(p.id, { is_published: !p.is_published }, p.is_published ? `${p.title} hidden` : `${p.title} published`)}>{p.is_published ? "Hide" : "Publish"}</RowButton>
            <RowButton aria-label={`Remove ${p.title}`} onClick={() => setConfirming({ title: `Remove ${p.title}?`, body: "The songs are not affected, and you can restore the playlist.", action: "Remove", run: () => update(p.id, { deleted_at: new Date().toISOString() }, `${p.title} removed`) })}>Remove</RowButton></>}</>}
        </MusicRow>))}</Panel> : <Nothing>No playlists yet.</Nothing>}
      {editing && (
        <Editor title={editing.id ? "Edit playlist" : "New playlist"} description={!canPublish && editing.is_published ? "This playlist is published. A LETT Music admin reviews your change before anything is updated." : "Hidden or removed songs are skipped for listeners."} onClose={() => { setEditing(null); void refresh(); }} onSave={() => save(editing)}>
          <Labelled label="Title"><input required maxLength={120} className={field} value={editing.title ?? ""} onChange={(e) => set({ title: e.target.value })} /></Labelled>
          <Group label="Cover"><MediaPicker label="Playlist cover" folder="music/covers" value={editing.cover_url} onChange={(cover_url) => set({ cover_url })} /></Group>
          <div className="md:col-span-2"><Labelled label="Description"><textarea className={area} value={editing.description ?? ""} onChange={(e) => set({ description: e.target.value })} /></Labelled></div>
          <div className="space-y-2 md:col-span-2">
            <Labelled label="Add songs"><input type="search" placeholder="Type a song title" className={field} value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} /></Labelled>
            {term.length > 1 && <ul>{found.data?.filter((s) => !editing.songs.some((x) => x.id === s.id)).map((s) => <li key={s.id}><Button type="button" variant="ghost" className="h-11 w-full justify-start" onClick={() => set({ songs: [...editing.songs, s] })}><Plus /><span className="truncate">{s.title}</span></Button></li>)}{found.data?.length === 0 && <li className="py-2 text-sm text-muted-foreground">No songs match.</li>}{found.isError && <li className="py-2 text-sm">Search failed. Try again.</li>}</ul>}
            <ol className="divide-y divide-border/60">{editing.songs.map((s, i) => <li key={s.id} className="flex items-center gap-1 text-sm"><span className="w-7 text-muted-foreground">{i + 1}</span><span className="min-w-0 flex-1 truncate">{s.title}</span>
              <RowButton size="icon" className="size-11" disabled={i === 0} aria-label={`Move ${s.title} up`} onClick={() => move(i, -1)}><ArrowUp /></RowButton><RowButton size="icon" className="size-11" disabled={i === editing.songs.length - 1} aria-label={`Move ${s.title} down`} onClick={() => move(i, 1)}><ArrowDown /></RowButton><RowButton size="icon" className="size-11" aria-label={`Take ${s.title} out`} onClick={() => set({ songs: editing.songs.filter((x) => x.id !== s.id) })}><X /></RowButton></li>)}</ol>
          </div>
        </Editor>)}
      <ConfirmDialog value={confirming} onClose={() => setConfirming(null)} />
    </div>
  );
}
