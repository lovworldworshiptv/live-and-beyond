import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { RotateCcw, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { beginMusicUpload, completeMusicUpload } from "@/lib/music.functions";
import { MAX_SONG_BYTES, songFileType } from "@/lib/music-access";
import { prepareSong, sendFile, titleFromFile } from "@/lib/music-upload";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { field, Labelled, newSlug, useArtistMode, type Album, type Artist } from "./shared";

/** Puts a song file and its separate preview clip in place for one track. */
export function useSongFiles() {
  const begin = useServerFn(beginMusicUpload);
  const complete = useServerFn(completeMusicUpload);
  return async (trackId: string, file: File, previewStart: number, onProgress: (percent: number, step: string) => void) => {
    const type = songFileType(file.name);
    if (!type) throw new Error("Use an MP3, M4A or AAC file.");
    if (file.size > MAX_SONG_BYTES) throw new Error("Songs can be up to 50 MB.");
    onProgress(0, "Making the 30-second preview");
    const { durationSeconds, preview } = await prepareSong(file, previewStart);
    const send = async (kind: "audio" | "preview", body: Blob, contentType: "audio/mpeg" | "audio/mp4" | "audio/aac" | "audio/wav", from: number, to: number) => {
      const { path, url } = await begin({ data: { trackId, kind, type: contentType } });
      await sendFile(url, body, contentType, (f) => onProgress(from + (to - from) * f, "Uploading"));
      onProgress(to, "Checking");
      const result = await complete({ data: { trackId, kind, path, durationSeconds } });
      if (!result.ok) throw new Error(result.message);
    };
    await send("preview", preview, "audio/wav", 0, 20);
    await send("audio", file, type, 20, 100);
  };
}

type Item = { key: string; file: File; artistId: string; albumId: string; start: number; trackId?: string; number?: number; percent: number; step: string; state: "waiting" | "working" | "done" | "failed" };

export function SongUploads({ artists, albums, onChanged }: { artists: Artist[]; albums: Album[]; onChanged: () => void }) {
  const mode = useArtistMode();
  const [artistId, setArtistId] = useState(mode?.artistId ?? "");
  const [albumId, setAlbumId] = useState("");
  const [start, setStart] = useState("30");
  const [items, setItems] = useState<Item[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const uploadFiles = useSongFiles();
  const busy = items.some((i) => i.state === "working" || i.state === "waiting");
  const patch = (key: string, values: Partial<Item>) => setItems((all) => all.map((i) => (i.key === key ? { ...i, ...values } : i)));

  async function run(item: Item) {
    patch(item.key, { state: "working", percent: 0, step: "Starting" });
    let trackId = item.trackId;
    try {
      if (!trackId) {
        const title = titleFromFile(item.file.name);
        const { data, error } = await supabase.from("music_tracks").insert({ title, slug: newSlug(title), primary_artist_id: item.artistId, album_id: item.albumId || null, track_number: item.number ?? null }).select("id").single();
        if (error) throw new Error(error.message);
        trackId = data.id;
        patch(item.key, { trackId }); // a retry continues this song instead of adding a second one
      }
      await uploadFiles(trackId, item.file, item.start, (percent, step) => patch(item.key, { percent, step }));
      patch(item.key, { state: "done", percent: 100, step: "Ready to edit" });
    } catch (e) {
      patch(item.key, { state: "failed", step: e instanceof Error ? e.message : "Upload failed. Try again." });
    }
    onChanged();
  }

  async function add(files: File[]) {
    if (!artistId) { toast.error("Choose the main artist first."); return; }
    let next = 1;
    if (albumId) {
      const { data, error } = await supabase.from("music_tracks").select("track_number").eq("album_id", albumId).order("track_number", { ascending: false, nullsFirst: false }).limit(1);
      if (error) { toast.error("Couldn't read the album. Try again."); return; }
      next = (data[0]?.track_number ?? 0) + 1;
    }
    const queued = files.map((file, i): Item => ({ key: crypto.randomUUID(), file, artistId, albumId, start: Math.max(0, Number(start) || 0), ...(albumId ? { number: next + i } : {}), percent: 0, step: "Waiting", state: "waiting" }));
    setItems((all) => [...all.filter((i) => i.state !== "done"), ...queued]);
    // One at a time: reading a song needs a lot of memory on phones.
    for (const item of queued) await run(item);
  }

  return (
    <section aria-label="Upload songs" className="rounded-xl border border-border bg-surface/50 p-4 sm:p-5">
      <h3 className="font-semibold">Upload songs</h3>
      <p className="mt-1 text-xs text-muted-foreground">MP3 or M4A, up to 50 MB each. Every song starts as a hidden draft.</p>
      <div className="mt-4 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_10rem_auto]">
        {!mode && <Labelled label="Main artist"><select className={field} value={artistId} onChange={(e) => { setArtistId(e.target.value); setAlbumId(""); }}><option value="">Choose artist</option>{artists.filter((a) => !a.deleted_at).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Labelled>}
        <Labelled label="Album (optional)"><select className={field} value={albumId} disabled={!artistId} onChange={(e) => setAlbumId(e.target.value)}><option value="">No album</option>{albums.filter((a) => !a.deleted_at && a.primary_artist_id === artistId).map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}</select></Labelled>
        <Labelled label="Preview starts at (sec)"><input type="number" min={0} className={field} value={start} onChange={(e) => setStart(e.target.value)} /></Labelled>
        <Button className="h-11" disabled={busy || !artistId} onClick={() => input.current?.click()}><Upload />Choose songs</Button>
        <input ref={input} type="file" multiple accept=".mp3,.m4a,.aac" aria-label="Song files" className="hidden" onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; if (files.length) void add(files); }} />
      </div>
      {items.length > 0 && <ul className="mt-4 space-y-3" aria-live="polite">{items.map((i) => (
        <li key={i.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm">
          <div className="min-w-0"><div className="flex justify-between gap-3"><span className="truncate">{i.file.name}</span><span className="shrink-0 tabular-nums text-muted-foreground">{Math.round(i.percent)}%</span></div><Progress className="mt-1.5" value={i.percent} aria-label={`${i.file.name} upload`} /><p className="mt-1 text-xs text-muted-foreground">{i.step}</p></div>
          {i.state === "failed" && <Button variant="outline" className="h-11" disabled={busy} aria-label={`Retry ${i.file.name}`} onClick={() => void run(i)}><RotateCcw />Retry</Button>}
        </li>))}</ul>}
    </section>
  );
}
