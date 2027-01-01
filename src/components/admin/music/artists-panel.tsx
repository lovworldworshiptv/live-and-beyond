import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { slugify } from "@/lib/channel-services";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { area, attempt, changedFields, proposeChange, ConfirmDialog, Cover, CoverButton, MusicImage, refreshMusic, Editor, field, Group, Labelled, MusicRow, Nothing, Panel, RowButton, StatusBadge, useCanPublish, type Album, type Artist, type Confirmation } from "./shared";

const LINKS = [["website", "Website"], ["instagram", "Instagram"], ["youtube", "YouTube"], ["facebook", "Facebook"], ["tiktok", "TikTok"], ["x", "X"]] as const;
type Draft = Partial<Omit<Artist, "social_links">> & { social_links: Record<string, string> };

export function ArtistsPanel({ artists }: { artists: Artist[]; albums: Album[] }) {
  const client = useQueryClient();
  const canPublish = useCanPublish();
  const [editing, setEditing] = useState<Draft | null>(null);
  const [confirming, setConfirming] = useState<Confirmation | null>(null);
  const refresh = () => refreshMusic(client);
  const active = artists.filter((a) => !a.deleted_at);
  const removed = artists.filter((a) => a.deleted_at);
  const update = async (id: string, values: Partial<Artist>, done: string) => {
    if (await attempt(() => supabase.from("music_artists").update(values).eq("id", id), done)) await refresh();
  };

  async function impact(artist: Artist, action: "Hide" | "Remove") {
    const count = async (table: "music_tracks" | "music_albums") => supabase.from(table).select("id", { count: "exact", head: true }).eq("primary_artist_id", artist.id).is("deleted_at", null);
    const [songs, albums] = await Promise.all([count("music_tracks"), count("music_albums")]);
    if (songs.error || albums.error) { toast.error("Couldn't count this artist's music. Nothing was changed."); return; }
    setConfirming({
      title: `${action} ${artist.name}?`,
      body: `This takes ${songs.count ?? 0} ${songs.count === 1 ? "song" : "songs"} and ${albums.count ?? 0} ${albums.count === 1 ? "album" : "albums"} out of LETT Music. Albums shared with another main artist stay. Nothing is erased, and you can bring it all back.`,
      action,
      run: () => action === "Hide" ? update(artist.id, { is_published: false }, `${artist.name} hidden`) : update(artist.id, { deleted_at: new Date().toISOString() }, `${artist.name} removed`),
    });
  }

  async function move(index: number, by: number) {
    const next = [...active];
    const [artist] = next.splice(index, 1);
    if (!artist) return;
    next.splice(index + by, 0, artist);
    for (const [order, a] of next.entries()) {
      if (a.sort_order === order + 1) continue;
      const { error } = await supabase.from("music_artists").update({ sort_order: order + 1 }).eq("id", a.id);
      if (error) { toast.error("Couldn't save the order. Try again."); break; }
    }
    await refresh();
  }

  async function save(draft: Draft) {
    const name = draft.name?.trim() ?? "";
    const slug = slugify(draft.slug || name);
    if (!name || !slug) { toast.error("Give the artist a name."); return false; }
    const values = { name, slug, photo_url: draft.photo_url || null, banner_url: draft.banner_url || null, biography: draft.biography?.trim() || null, is_featured: !!draft.is_featured,
      social_links: Object.fromEntries(Object.entries(draft.social_links).filter(([, url]) => url.trim())) };
    const live = !canPublish && artists.find((a) => a.id === draft.id && a.is_published);
    if (live) {
      const { is_featured: _feature, ...fields } = values;
      const proposed = changedFields(live, fields);
      if (!Object.keys(proposed).length) { toast.error("Nothing has changed."); return false; }
      return attempt(() => proposeChange(live.id, "artist", live.id, proposed), "Change sent for approval");
    }
    const ok = await attempt(async () => {
      const { error } = draft.id ? await supabase.from("music_artists").update(values).eq("id", draft.id) : await supabase.from("music_artists").insert({ ...values, sort_order: active.length + 1 });
      return { error: error?.code === "23505" ? { message: "Another artist already uses that page address." } : error };
    }, `${name} saved`);
    if (ok) await refresh();
    return ok;
  }

  const edit = (a: Artist) => setEditing({ ...a, social_links: (a.social_links ?? {}) as Record<string, string> });
  const set = (values: Partial<Draft>) => setEditing((d) => d && { ...d, ...values });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">{active.length} artists, in the order listeners will see them.</p><Button className="h-11" onClick={() => setEditing({ social_links: {} })}><Plus />New artist</Button></div>
      {active.length ? <Panel>{active.map((a, i) => (
        <MusicRow key={a.id} art={<CoverButton url={a.photo_url} round name={a.name} onClick={() => edit(a)} />} title={a.name} detail={a.is_featured ? "Featured" : `/${a.slug}`} badge={<StatusBadge status={a.is_published ? "approved" : "hidden"} />}>
          {canPublish && <><RowButton size="icon" className="size-11" disabled={i === 0} aria-label={`Move ${a.name} up`} onClick={() => void move(i, -1)}><ArrowUp /></RowButton>
          <RowButton size="icon" className="size-11" disabled={i === active.length - 1} aria-label={`Move ${a.name} down`} onClick={() => void move(i, 1)}><ArrowDown /></RowButton></>}
          <RowButton aria-label={`Edit ${a.name}`} onClick={() => edit(a)}>{!canPublish && a.is_published ? "Propose change" : "Edit"}</RowButton>
          {canPublish && <><RowButton aria-label={`${a.is_published ? "Hide" : "Publish"} ${a.name}`} onClick={() => a.is_published ? void impact(a, "Hide") : void update(a.id, { is_published: true }, `${a.name} published`)}>{a.is_published ? "Hide" : "Publish"}</RowButton>
          <RowButton aria-label={`Remove ${a.name}`} onClick={() => void impact(a, "Remove")}>Remove</RowButton></>}
        </MusicRow>))}</Panel> : <Nothing>No artists yet. Add the first one to begin.</Nothing>}
      {removed.length > 0 && <section><h3 className="mb-2 text-sm font-semibold">Removed artists</h3><Panel>{removed.map((a) => (
        <MusicRow key={a.id} art={<Cover url={a.photo_url} round />} title={a.name} detail="Their songs and albums are kept" badge={<StatusBadge status="removed" />}>{canPublish && <RowButton aria-label={`Restore ${a.name}`} onClick={() => void update(a.id, { deleted_at: null }, `${a.name} restored`)}>Restore</RowButton>}</MusicRow>))}</Panel></section>}
      {editing && (
        <Editor title={editing.id ? `Edit ${editing.name}` : "New artist"} description={!canPublish && editing.is_published ? "This page is published. A LETT Music admin reviews your change before anything is updated." : "Changes to a published artist go live when LETT Music is on."} onClose={() => setEditing(null)} onSave={() => save(editing)}>
          <Labelled label="Artist name"><input required maxLength={120} className={field} value={editing.name ?? ""} onChange={(e) => set({ name: e.target.value })} /></Labelled>
          <Labelled label="Page address" hint="Made from the name when left blank"><input className={field} value={editing.slug ?? ""} onChange={(e) => set({ slug: e.target.value })} /></Labelled>
          <Group label="Photo"><MusicImage label="Artist photo" folder="music/artists" value={editing.photo_url} onChange={(photo_url) => set({ photo_url })} /></Group>
          <Group label="Banner"><MusicImage label="Artist banner" folder="music/artists" previewAspect="video" value={editing.banner_url} onChange={(banner_url) => set({ banner_url })} /></Group>
          <div className="md:col-span-2"><Labelled label="Biography"><textarea maxLength={5000} className={area} value={editing.biography ?? ""} onChange={(e) => set({ biography: e.target.value })} /></Labelled></div>
          {LINKS.map(([key, label]) => <Labelled key={key} label={label}><input type="url" placeholder="https://" className={field} value={editing.social_links[key] ?? ""} onChange={(e) => set({ social_links: { ...editing.social_links, [key]: e.target.value } })} /></Labelled>)}
          {canPublish && <label className="flex min-h-11 items-center justify-between gap-3 text-sm md:col-span-2">Feature this artist<Switch checked={!!editing.is_featured} onCheckedChange={(is_featured) => set({ is_featured })} /></label>}
        </Editor>)}
      <ConfirmDialog value={confirming} onClose={() => setConfirming(null)} />
    </div>
  );
}
