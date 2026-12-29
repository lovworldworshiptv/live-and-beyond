import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { MediaPicker } from "@/components/media-picker";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { area, attempt, ConfirmDialog, Cover, CreditsPicker, Editor, field, Group, Labelled, MusicRow, newSlug, Nothing, Panel, RowButton, saveCredits, StatusBadge, type Album, type Artist, type Confirmation, type Credit } from "./shared";

const TYPES: Record<string, string> = { album: "Album", ep: "EP", single: "Single" };
type Draft = Partial<Album> & { credits: Credit[]; before: Credit[] };

export function AlbumsPanel({ artists, albums }: { artists: Artist[]; albums: Album[] }) {
  const client = useQueryClient();
  const [editing, setEditing] = useState<Draft | null>(null);
  const [confirming, setConfirming] = useState<Confirmation | null>(null);
  const refresh = () => client.invalidateQueries({ queryKey: ["admin-music"] });
  const nameOf = (id: string) => artists.find((a) => a.id === id)?.name ?? "Unknown artist";
  const update = async (id: string, values: Partial<Album>, done: string) => {
    if (await attempt(() => supabase.from("music_albums").update(values).eq("id", id), done)) await refresh();
  };

  async function open(album: Album) {
    const { data, error } = await supabase.from("music_album_artists").select("artist_id, role").eq("album_id", album.id).order("position");
    if (error) { toast.error("Couldn't open this album. Try again."); return; }
    setEditing({ ...album, credits: data, before: data });
  }
  async function publish(album: Album) {
    const { count, error } = await supabase.from("music_tracks").select("id", { count: "exact", head: true }).eq("album_id", album.id).is("deleted_at", null);
    if (error) { toast.error("Couldn't check this album's songs. Try again."); return; }
    if (!count) { toast.error("Add at least one song before publishing."); return; }
    setConfirming({
      title: `Publish ${album.title}?`, action: "Publish",
      body: `This publishes the ${TYPES[album.album_type]?.toLowerCase()} and all ${count} of its ${count === 1 ? "song" : "songs"} together. If any song is missing its file, preview, cover or rights, the ${TYPES[album.album_type]?.toLowerCase()} stays unpublished and you'll be told which.`,
      run: async () => {
        const ok = await attempt(async () => {
          const songs = await supabase.from("music_tracks").update({ status: "approved" }).eq("album_id", album.id).is("deleted_at", null).neq("status", "approved");
          return songs.error ? songs : supabase.from("music_albums").update({ status: "approved" }).eq("id", album.id);
        }, `${album.title} published`);
        if (ok) await refresh();
      },
    });
  }
  const remove = (album: Album) => setConfirming({ title: `Remove ${album.title}?`, body: "The album and its songs leave LETT Music. Nothing is erased, and you can restore it.", action: "Remove", run: () => update(album.id, { deleted_at: new Date().toISOString() }, `${album.title} removed`) });

  async function save(d: Draft) {
    const title = d.title?.trim() ?? "";
    if (!title || !d.primary_artist_id) { toast.error("Add a title and main artist."); return false; }
    const values = { title, primary_artist_id: d.primary_artist_id, album_type: d.album_type ?? "album", cover_url: d.cover_url || null, release_date: d.release_date || null, description: d.description?.trim() || null, copyright_line: d.copyright_line?.trim() || null, is_featured: !!d.is_featured };
    const ok = await attempt(async () => {
      const saved = d.id ? await supabase.from("music_albums").update(values).eq("id", d.id).select("id").single() : await supabase.from("music_albums").insert({ ...values, slug: newSlug(title) }).select("id").single();
      if (saved.error) return saved;
      setEditing((now) => now && { ...now, id: saved.data.id });
      return saveCredits("album", saved.data.id, d.before, d.credits.filter((c) => c.artist_id !== d.primary_artist_id));
    }, `${title} saved`);
    if (ok) await refresh();
    return ok;
  }

  const set = (values: Partial<Draft>) => setEditing((d) => d && { ...d, ...values });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">Create the release, add its songs, then publish.</p><Button className="h-11" onClick={() => setEditing({ album_type: "album", credits: [], before: [] })}><Plus />New album</Button></div>
      {albums.length ? <Panel>{albums.map((a) => (
        <MusicRow key={a.id} art={<Cover url={a.cover_url} />} title={a.title} detail={[TYPES[a.album_type], nameOf(a.primary_artist_id), a.release_date].filter(Boolean).join(" · ")} badge={<StatusBadge status={a.deleted_at ? "removed" : a.status} />}>
          {a.deleted_at ? <RowButton aria-label={`Restore ${a.title}`} onClick={() => void update(a.id, { deleted_at: null }, `${a.title} restored`)}>Restore</RowButton> : <>
            <RowButton aria-label={`Edit ${a.title}`} onClick={() => void open(a)}>Edit</RowButton>
            <RowButton aria-label={`${a.status === "approved" ? "Hide" : "Publish"} ${a.title}`} onClick={() => a.status === "approved" ? void update(a.id, { status: "draft" }, `${a.title} hidden`) : void publish(a)}>{a.status === "approved" ? "Hide" : "Publish"}</RowButton>
            <RowButton aria-label={`Remove ${a.title}`} onClick={() => remove(a)}>Remove</RowButton></>}
        </MusicRow>))}</Panel> : <Nothing>No albums yet. Singles and EPs go here too.</Nothing>}
      {editing && (
        <Editor title={editing.id ? "Edit album" : "New album"} description="Add songs from the Songs tab once this is saved." onClose={() => { setEditing(null); void refresh(); }} onSave={() => save(editing)}>
          <Labelled label="Title"><input required maxLength={200} className={field} value={editing.title ?? ""} onChange={(e) => set({ title: e.target.value })} /></Labelled>
          <Labelled label="Main artist"><select required className={field} value={editing.primary_artist_id ?? ""} onChange={(e) => set({ primary_artist_id: e.target.value })}><option value="">Choose artist</option>{artists.filter((a) => !a.deleted_at || a.id === editing.primary_artist_id).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Labelled>
          <Labelled label="Type"><select className={field} value={editing.album_type} onChange={(e) => set({ album_type: e.target.value })}>{Object.entries(TYPES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></Labelled>
          <Labelled label="Release date" hint="A future date keeps it hidden until then"><input type="date" className={field} value={editing.release_date ?? ""} onChange={(e) => set({ release_date: e.target.value })} /></Labelled>
          <div className="md:col-span-2"><Group label="Cover"><MediaPicker label="Album cover" folder="music/covers" value={editing.cover_url} onChange={(cover_url) => set({ cover_url })} /></Group></div>
          <div className="md:col-span-2"><Group label="Other artists"><CreditsPicker artists={artists} exclude={editing.primary_artist_id ?? ""} value={editing.credits} onChange={(credits) => set({ credits })} /></Group></div>
          <div className="md:col-span-2"><Labelled label="Description"><textarea className={area} value={editing.description ?? ""} onChange={(e) => set({ description: e.target.value })} /></Labelled></div>
          <Labelled label="Copyright line"><input className={field} value={editing.copyright_line ?? ""} onChange={(e) => set({ copyright_line: e.target.value })} /></Labelled>
          <label className="flex min-h-11 items-center justify-between gap-3 text-sm md:pt-5">Feature this release<Switch checked={!!editing.is_featured} onCheckedChange={(is_featured) => set({ is_featured })} /></label>
        </Editor>)}
      <ConfirmDialog value={confirming} onClose={() => setConfirming(null)} />
    </div>
  );
}
