import { useDeferredValue, useEffect, useRef, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getMusicPlayback } from "@/lib/music.functions";
import { formatDuration, missingForPublish } from "@/lib/music-access";
import { pauseOtherMedia } from "@/lib/media-playback";
import { BrandLoader } from "@/components/brand-loader";
import { Button } from "@/components/ui/button";
import { SongUploads } from "./song-uploads";
import { LyricsEditor } from "./lyrics-editor";
import { loadSong, SongEditor, type SongDraft } from "./song-editor";
import { attempt, proposeChange, useArtistMode, useCanPublish, ConfirmDialog, Cover, Editor, field, Labelled, musicMeta, MusicRow, Nothing, Panel, RowButton, StatusBadge, area, type Album, type Artist, type Confirmation, type Track } from "./shared";

const PAGE = 50;

export function SongsPanel({ artists, albums }: { artists: Artist[]; albums: Album[] }) {
  const client = useQueryClient();
  const mode = useArtistMode();
  const canPublish = useCanPublish();
  const [lyrics, setLyrics] = useState<Track | null>(null);
  const openPlayback = useServerFn(getMusicPlayback);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<SongDraft | null>(null);
  const [returning, setReturning] = useState<{ track: Track; reason: string } | null>(null);
  const [confirming, setConfirming] = useState<Confirmation | null>(null);
  const [playing, setPlaying] = useState<{ title: string; url: string } | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const term = useDeferredValue(search.trim());
  const songs = useQuery({
    queryKey: ["admin-music", "songs", mode?.artistId ?? null, term, status, page], meta: musicMeta, placeholderData: keepPreviousData,
    queryFn: async () => {
      let q = supabase.from("music_tracks").select("*", { count: "exact" });
      if (mode) q = q.eq("primary_artist_id", mode.artistId);
      q = status === "removed" ? q.not("deleted_at", "is", null) : q.is("deleted_at", null);
      if (status !== "all" && status !== "removed") q = q.eq("status", status);
      if (term) q = q.ilike("title", `%${term.replace(/[%_\\]/g, "\\$&")}%`);
      const { data, count, error } = await q.order("created_at", { ascending: false }).order("id").range(page * PAGE, page * PAGE + PAGE - 1);
      if (error) throw new Error(error.message);
      return { rows: data, count: count ?? 0 };
    },
  });
  const refresh = () => client.invalidateQueries({ queryKey: ["admin-music"] });
  const update = async (id: string, values: Partial<Track>, done: string) => {
    const ok = await attempt(() => supabase.from("music_tracks").update(values).eq("id", id), done);
    if (ok) await refresh();
    return ok;
  };
  useEffect(() => { if (playing && audio.current) void audio.current.play().catch(() => { /* the visible controls start it */ }); }, [playing]);

  async function listen(track: Track, clip: boolean) {
    try {
      const result = await openPlayback({ data: { trackId: track.id, clip } });
      if (result.mode === "none") toast.error("This song has no file to play yet.");
      else setPlaying({ title: `${track.title}${clip ? " (preview)" : ""}`, url: result.url });
    } catch { toast.error("Couldn't play this song. Try again."); }
  }

  const albumOf = (t: Track) => albums.find((a) => a.id === t.album_id);
  const pages = Math.ceil((songs.data?.count ?? 0) / PAGE);
  return (
    <div className="space-y-5">
      {(!mode || mode.canEdit) && <SongUploads artists={artists} albums={albums} onChanged={() => void refresh()} />}
      <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
        <input type="search" aria-label="Search songs" placeholder="Search songs" className={field} value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        <select aria-label="Show songs" className={field} value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }}><option value="all">All songs</option><option value="draft">Drafts</option><option value="submitted">Waiting for approval</option><option value="approved">Published</option><option value="rejected">Sent back</option><option value="removed">Removed</option></select>
      </div>
      {playing && <section aria-label="Song preview" className="sticky top-20 z-20 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-3"><span className="min-w-0 flex-1 basis-40 truncate text-sm font-medium">{playing.title}</span><audio ref={audio} onPlay={(e) => pauseOtherMedia(e.currentTarget)} key={playing.url} src={playing.url} controls className="h-11 min-w-0 flex-1 basis-64" /><RowButton onClick={() => setPlaying(null)}>Close</RowButton></section>}
      {songs.isPending ? <BrandLoader variant="section" label="Loading songs" /> : songs.isError ? <div className="text-center"><p>Songs could not be loaded.</p><Button className="mt-3 h-11" onClick={() => void songs.refetch()}>Try again</Button></div> : songs.data.rows.length ? <Panel>{songs.data.rows.map((t) => {
        const album = albumOf(t);
        const missing = missingForPublish(t, album?.cover_url ?? null);
        const shown = !canPublish ? missing.filter((m) => m !== "rights confirmation") : missing;
        return (
          <MusicRow key={t.id} art={<Cover url={t.cover_url ?? album?.cover_url ?? null} />} title={t.title} badge={<StatusBadge status={t.deleted_at ? "removed" : t.status} />}
            detail={<>{[artists.find((a) => a.id === t.primary_artist_id)?.name, album?.title, formatDuration(t.duration_seconds), t.access === "free" ? "Free" : "Premium"].filter(Boolean).join(" · ")}{shown.length > 0 && <span className="block">Still needs: {shown.join(", ")}</span>}{t.status === "rejected" && <span className="block">Reason: {t.rejection_reason}</span>}</>}>
            {t.audio_ready && <RowButton aria-label={`Play ${t.title}`} onClick={() => void listen(t, false)}>Play</RowButton>}
            {t.preview_ready && <RowButton aria-label={`Play preview of ${t.title}`} onClick={() => void listen(t, true)}>Preview</RowButton>}
            {mode ? mode.canEdit && !t.deleted_at && <>
              <RowButton aria-label={`Edit ${t.title}`} onClick={() => void loadSong(t).then(setEditing, (e: Error) => toast.error(e.message))}>{t.status === "approved" || t.status === "submitted" ? "Propose change" : "Edit"}</RowButton>
              <RowButton aria-label={`Lyrics for ${t.title}`} onClick={() => setLyrics(t)}>Lyrics</RowButton>
              {(t.status === "draft" || t.status === "rejected") && <RowButton aria-label={`Submit ${t.title}`} disabled={missing.some((m) => m !== "rights confirmation")} onClick={() => void update(t.id, { status: "submitted" }, `${t.title} sent for approval`)}>Submit for approval</RowButton>}
              {t.status === "approved" && <RowButton aria-label={`Ask to take down ${t.title}`} onClick={() => setConfirming({ title: `Ask to take down ${t.title}?`, body: "Lettflix will review your request. The song stays live until then.", action: "Send request", run: () => attempt(() => proposeChange(mode.artistId, "takedown", t.id, {}), "Request sent") })}>Ask for takedown</RowButton>}</>
            : !canPublish ? !t.deleted_at && <>
              <RowButton aria-label={`Edit ${t.title}`} onClick={() => void loadSong(t).then(setEditing, (e: Error) => toast.error(e.message))}>Edit</RowButton>
              <RowButton aria-label={`Lyrics for ${t.title}`} onClick={() => setLyrics(t)}>Lyrics</RowButton>
              {(t.status === "draft" || t.status === "rejected") && <RowButton aria-label={`Submit ${t.title}`} disabled={shown.length > 0} onClick={() => void update(t.id, { status: "submitted" }, `${t.title} sent for approval`)}>Submit for approval</RowButton>}</>
            : t.deleted_at ? <RowButton aria-label={`Restore ${t.title}`} onClick={() => void update(t.id, { deleted_at: null }, `${t.title} restored`)}>Restore</RowButton> : <>
              <RowButton aria-label={`Edit ${t.title}`} onClick={() => void loadSong(t).then(setEditing, (e: Error) => toast.error(e.message))}>Edit</RowButton>
              <RowButton aria-label={`Lyrics for ${t.title}`} onClick={() => setLyrics(t)}>Lyrics</RowButton>
              {t.status === "approved" ? <RowButton aria-label={`Hide ${t.title}`} onClick={() => void update(t.id, { status: "draft" }, `${t.title} hidden`)}>Hide</RowButton> : <RowButton disabled={missing.length > 0} aria-label={`Publish ${t.title}`} onClick={() => void update(t.id, { status: "approved" }, `${t.title} published`)}>Publish</RowButton>}
              {t.status === "submitted" && <RowButton aria-label={`Send back ${t.title}`} onClick={() => setReturning({ track: t, reason: "" })}>Send back</RowButton>}
              <RowButton aria-label={`Remove ${t.title}`} onClick={() => setConfirming({ title: `Remove ${t.title}?`, body: "The song leaves LETT Music and any album or playlist it is in. Nothing is erased, and you can restore it.", action: "Remove", run: () => update(t.id, { deleted_at: new Date().toISOString() }, `${t.title} removed`) })}>Remove</RowButton></>}
          </MusicRow>);
      })}</Panel> : <Nothing>{term || status !== "all" ? "No songs match." : "No songs yet. Choose an artist above and upload the first one."}</Nothing>}
      {pages > 1 && <div className="flex items-center justify-center gap-3 text-sm"><Button variant="outline" className="h-11" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>Page {page + 1} of {pages}<Button variant="outline" className="h-11" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</Button></div>}
      {lyrics && <LyricsEditor key={lyrics.id} track={lyrics} onClose={() => setLyrics(null)} />}
      {editing && <SongEditor key={editing.id} song={editing} artists={artists} albums={albums} onClose={() => setEditing(null)} onChanged={() => void refresh()} />}
      {returning && <Editor title={`Send back ${returning.track.title}`} description="The artist sees this reason and can fix and resubmit the song." onClose={() => setReturning(null)} onSave={() => update(returning.track.id, { status: "rejected", rejection_reason: returning.reason.trim() }, "Sent back")}><div className="md:col-span-2"><Labelled label="Reason"><textarea required className={area} value={returning.reason} onChange={(e) => setReturning({ ...returning, reason: e.target.value })} /></Labelled></div></Editor>}
      <ConfirmDialog value={confirming} onClose={() => setConfirming(null)} />
    </div>
  );
}
