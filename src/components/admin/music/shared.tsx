import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { MediaPicker } from "@/components/media-picker";
import { beginArtistImage, completeArtistImage } from "@/lib/music.functions";
import { sendFile } from "@/lib/music-upload";
import { useAuth } from "@/hooks/use-auth";
import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { pictureProblem } from "@/lib/music-access";
import { Camera, Loader2, Music } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { slugify } from "@/lib/channel-services";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

type Tables = Database["public"]["Tables"];
export type Artist = Tables["music_artists"]["Row"];
export type Album = Tables["music_albums"]["Row"];
export type Track = Tables["music_tracks"]["Row"];
export type Playlist = Tables["music_playlists"]["Row"];
export type Credit = { artist_id: string; role: string };

export const field = "w-full min-w-0 h-11 px-3 rounded-md bg-elevated border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/50";
export const area = "w-full min-h-24 px-3 py-2 rounded-md bg-elevated border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/50";

/** Unreleased music must never be written to the device's saved cache. */
export const musicMeta = { persist: false } as const;

async function allRows<T>(page: (from: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await page(rows.length);
    if (error) throw new Error(error.message);
    if (!data?.length) return rows;
    rows.push(...data);
  }
}
export const artistsQuery = queryOptions({
  queryKey: ["admin-music", "artists"], meta: musicMeta,
  queryFn: () => allRows<Artist>((from) => supabase.from("music_artists").select("*").order("sort_order").order("id").range(from, from + 499)),
});
export const albumsQuery = queryOptions({
  queryKey: ["admin-music", "albums"], meta: musicMeta,
  queryFn: () => allRows<Album>((from) => supabase.from("music_albums").select("*").order("created_at", { ascending: false }).order("id").range(from, from + 499)),
});

/** After any save: the admin lists, and the pages and player where listeners see the same music. */
export const refreshMusic = (client: QueryClient) => Promise.all([client.invalidateQueries({ queryKey: ["admin-music"] }), client.invalidateQueries({ queryKey: ["music", "catalog"] })]);

export const newSlug = (title: string) => `${slugify(title) || "music"}-${crypto.randomUUID().slice(0, 6)}`;

/** Runs a save, reports the database's own plain-language reason when it refuses. */
export async function attempt(work: () => PromiseLike<{ error: { message: string } | null }>, done: string): Promise<boolean> {
  try {
    const { error } = await work();
    if (error) throw new Error(error.message);
    toast.success(done);
    return true;
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Couldn't save. Try again.");
    return false;
  }
}

/** Saves the credited artists of a song or album as one replacement list. */
export async function saveCredits(kind: "track" | "album", id: string, before: Credit[], after: Credit[]) {
  const same = (a: Credit) => (b: Credit) => a.artist_id === b.artist_id && a.role === b.role;
  for (const gone of before.filter((c) => !after.some(same(c)))) {
    const { error } = kind === "track"
      ? await supabase.from("music_track_artists").delete().match({ track_id: id, artist_id: gone.artist_id, role: gone.role })
      : await supabase.from("music_album_artists").delete().match({ album_id: id, artist_id: gone.artist_id, role: gone.role });
    if (error) return { error };
  }
  if (!after.length) return { error: null };
  const { error } = kind === "track"
    ? await supabase.from("music_track_artists").upsert(after.map((c, position) => ({ ...c, track_id: id, position })))
    : await supabase.from("music_album_artists").upsert(after.map((c, position) => ({ ...c, album_id: id, position })));
  return { error };
}

export function Labelled({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className="block min-w-0"><span className="mb-1.5 block text-xs font-medium text-muted-foreground">{label}</span>{children}{hint && <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>}</label>;
}

/** Same as Labelled for controls that hold several inputs, where a label element would misdirect taps. */
export function Group({ label, children }: { label: string; children: ReactNode }) {
  return <div role="group" aria-label={label} className="min-w-0"><span className="mb-1.5 block text-xs font-medium text-muted-foreground">{label}</span>{children}</div>;
}

/** Lets a picture hold the Save button until it has finished uploading. */
const UploadingContext = createContext<(on: boolean) => void>(() => undefined);

export function Editor({ title, description, onClose, onSave, children }: { title: string; description: string; onClose: () => void; onSave: () => Promise<boolean>; children: ReactNode }) {
  const [saving, setSaving] = useState(false);
  const [uploads, setUploads] = useState(0);
  const track = useCallback((on: boolean) => setUploads((n) => n + (on ? 1 : -1)), []);
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent className="flex max-h-[90dvh] max-w-3xl flex-col gap-0 overflow-hidden p-0" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader className="border-b border-border px-5 py-4 pr-12 text-left"><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader>
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={async (e) => { e.preventDefault(); setSaving(true); const ok = await onSave(); setSaving(false); if (ok) onClose(); }}>
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-5 md:grid-cols-2 md:content-start"><UploadingContext.Provider value={track}>{children}</UploadingContext.Provider></div>
          <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
            <Button type="button" variant="ghost" className="h-11" disabled={saving} onClick={onClose}>Cancel</Button>
            <Button type="submit" className="h-11" disabled={saving || uploads > 0}>{(saving || uploads > 0) && <Loader2 className="animate-spin" />}{uploads > 0 ? "Uploading picture" : "Save"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export type Confirmation = { title: string; body: string; action: string; run: () => Promise<unknown> };
export function ConfirmDialog({ value, onClose }: { value: Confirmation | null; onClose: () => void }) {
  return (
    <AlertDialog open={!!value} onOpenChange={(open) => { if (!open) onClose(); }}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{value?.title}</AlertDialogTitle><AlertDialogDescription>{value?.body}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel className="h-11">Cancel</AlertDialogCancel><AlertDialogAction className="h-11" onClick={() => void value?.run()}>{value?.action}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const STATUS: Record<string, string> = { draft: "Draft", submitted: "Waiting", approved: "Published", rejected: "Sent back", removed: "Removed", hidden: "Hidden" };
export function StatusBadge({ status }: { status: string }) {
  return <span className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs ${status === "approved" ? "border-link/40 text-link" : status === "removed" || status === "rejected" ? "border-destructive/50 text-foreground" : "border-border text-muted-foreground"}`}>{STATUS[status] ?? status}</span>;
}

export function Cover({ url, round }: { url: string | null; round?: boolean }) {
  return <span className={`grid size-14 shrink-0 place-items-center overflow-hidden bg-elevated ${round ? "rounded-full" : "rounded-md"}`}>{url ? <img src={url} alt="" loading="lazy" className="size-full object-cover" /> : <Music className="size-5 text-muted-foreground" />}</span>;
}

/** The picture in a list row, as a shortcut to where it is changed. */
export function CoverButton({ name, onClick, ...cover }: React.ComponentProps<typeof Cover> & { name: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={`${cover.url ? "Change" : "Add"} picture for ${name}`} onClick={onClick} className="relative shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
      <Cover {...cover} />
      <span className="absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-full border border-border bg-surface text-foreground"><Camera className="size-3.5" /></span>
    </button>
  );
}

/** One list row: artwork, words, then actions that drop below on narrow screens. */
export function MusicRow({ art, title, detail, badge, children }: { art: ReactNode; title: string; detail: ReactNode; badge: ReactNode; children: ReactNode }) {
  return (
    <li className="flex flex-col gap-3 border-b border-border/60 py-3 last:border-0 lg:flex-row lg:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {art}
        <div className="min-w-0 flex-1"><div className="flex min-w-0 items-center gap-2"><span className="truncate font-medium">{title}</span>{badge}</div><div className="mt-0.5 text-xs text-muted-foreground">{detail}</div></div>
      </div>
      <div className="flex flex-wrap items-center gap-1 lg:justify-end">{children}</div>
    </li>
  );
}
export function RowButton({ children, ...props }: React.ComponentProps<typeof Button>) {
  return <Button type="button" variant="ghost" size="sm" className="h-11 px-3" {...props}>{children}</Button>;
}
export function Panel({ children }: { children: ReactNode }) { return <ul className="rounded-xl border border-border bg-surface/50 px-4 sm:px-5">{children}</ul>; }
export function Nothing({ children }: { children: ReactNode }) { return <p className="rounded-xl border border-dashed border-border px-4 py-12 text-center text-sm text-muted-foreground">{children}</p>; }

const ROLES = [["main", "Main artist"], ["featured", "Featured"], ["producer", "Producer"], ["writer", "Writer"]] as const;
export function CreditsPicker({ artists, value, onChange, exclude }: { artists: Artist[]; value: Credit[]; onChange: (next: Credit[]) => void; exclude: string }) {
  const options = artists.filter((a) => !a.deleted_at && a.id !== exclude);
  const [artistId, setArtistId] = useState("");
  const [role, setRole] = useState("featured");
  const nameOf = (id: string) => artists.find((a) => a.id === id)?.name ?? "Unknown artist";
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <select aria-label="Artist to credit" className={`${field} flex-1 basis-40`} value={artistId} onChange={(e) => setArtistId(e.target.value)}><option value="">Choose artist</option>{options.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        <select aria-label="Credit" className={`${field} flex-1 basis-32`} value={role} onChange={(e) => setRole(e.target.value)}>{ROLES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
        <Button type="button" variant="outline" className="h-11" disabled={!artistId || value.some((c) => c.artist_id === artistId && c.role === role)} onClick={() => { onChange([...value, { artist_id: artistId, role }]); setArtistId(""); }}>Add credit</Button>
      </div>
      {value.length > 0 && <ul className="flex flex-wrap gap-2">{value.map((c) => <li key={c.artist_id + c.role}><Button type="button" variant="outline" className="h-11 rounded-full" aria-label={`Remove ${nameOf(c.artist_id)}`} onClick={() => onChange(value.filter((x) => x !== c))}>{nameOf(c.artist_id)} · {ROLES.find(([key]) => key === c.role)?.[1]} ×</Button></li>)}</ul>}
    </div>
  );
}

/** Set while an artist works in their own dashboard: approval-only controls disappear. */
export type ArtistMode = { artistId: string; canEdit: boolean } | null;
export const ArtistModeContext = createContext<ArtistMode>(null);
export const useArtistMode = () => useContext(ArtistModeContext);
/** LETT Music admins publish, price, feature and remove. Editors prepare and submit; the database enforces the same line. */
export const useCanPublish = () => { const { isMusicAdmin } = useAuth(); return !useArtistMode() && isMusicAdmin; };

export function MusicImage({ onUploadingChange, ...given }: Omit<React.ComponentProps<typeof MediaPicker>, "upload" | "check" | "accept">) {
  const mode = useArtistMode();
  const begin = useServerFn(beginArtistImage);
  const complete = useServerFn(completeArtistImage);
  const hold = useContext(UploadingContext);
  const props = { previewAspect: "square" as const, ...given, accept: "image/jpeg,image/png,image/webp", check: pictureProblem, onUploadingChange: (on: boolean) => { hold(on); onUploadingChange?.(on); } };
  if (!mode) return <MediaPicker {...props} />;
  return <MediaPicker {...props} upload={async (file) => {
    const { path, url } = await begin({ data: { artistId: mode.artistId, type: file.type as "image/jpeg" | "image/png" | "image/webp" } });
    await sendFile(url, file, file.type, () => undefined);
    return (await complete({ data: { artistId: mode.artistId, path } })).url;
  }} />;
}

/** Sends a proposed change to something already live. The approved version stays until an admin decides. */
export async function proposeChange(artistId: string, entity: "artist" | "album" | "track" | "lyrics" | "takedown", id: string, proposed: Record<string, unknown>) {
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: { message: "Sign in again, then retry." } };
  return supabase.from("music_revisions").insert({ artist_id: artistId, entity_type: entity, entity_id: id, proposed: proposed as never, submitted_by: data.user.id });
}
/** Submitted and live work is locked for everyone but LETT Music admins; the database refuses direct changes. */
export const isLocked = (canPublish: boolean, status: string | undefined) => !canPublish && (status === "approved" || status === "submitted");
/** Only the fields that differ, so a reviewer sees exactly what would change. */
export function changedFields(before: Record<string, unknown>, after: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(after).filter(([key, value]) => JSON.stringify(value ?? null) !== JSON.stringify(before[key] ?? null)));
}
