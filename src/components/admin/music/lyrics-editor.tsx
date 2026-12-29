import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getMusicPlayback } from "@/lib/music.functions";
import { formatDuration } from "@/lib/music-access";
import { parseLrc, plainLines, readTimed, type TimedLine } from "@/lib/music-lyrics";
import { pauseOtherMedia } from "@/lib/media-playback";
import { TimedLyrics } from "@/components/music/lyrics-view";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { area, attempt, field, proposeChange, useArtistMode, useCanPublish, type Track } from "./shared";

/** Paste words or an LRC file, then tap in time with the song. */
export function LyricsEditor({ track, onClose }: { track: Track; onClose: () => void }) {
  const mode = useArtistMode();
  const canPublish = useCanPublish();
  const client = useQueryClient();
  const openPlayback = useServerFn(getMusicPlayback);
  const audio = useRef<HTMLAudioElement>(null);
  const [step, setStep] = useState<"words" | "time" | "preview">("words");
  const [text, setText] = useState("");
  const [lines, setLines] = useState<TimedLine[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [speed, setSpeed] = useState(1);
  const [time, setTime] = useState(0);
  const [saving, setSaving] = useState(false);
  const words = plainLines(text);
  const next = words[lines.length];

  useEffect(() => {
    let gone = false;
    void supabase.from("music_lyrics").select("plain_text, synced_lines, status").eq("track_id", track.id).maybeSingle().then(({ data, error }) => {
      if (gone) return;
      if (error) { toast.error("Couldn't open the lyrics. Try again."); onClose(); return; }
      const timed = readTimed(data?.synced_lines);
      setText(data?.plain_text || timed?.map((l) => l.text).join("\n") || ""); setLines(timed ?? []); setStatus(data?.status ?? null); setReady(true);
    });
    if (track.audio_ready) void openPlayback({ data: { trackId: track.id } }).then((r) => { if (!gone && r.mode === "full") setUrl(r.url); }, () => undefined);
    return () => { gone = true; };
    // Opens once per song; the parent remounts it with a key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mark = () => {
    const at = audio.current?.currentTime ?? 0;
    if (next === undefined) return;
    if (at < (lines.at(-1)?.at ?? 0)) { toast.error("That is earlier than the last line. Undo first, or play on."); return; }
    setLines([...lines, { at: Math.round(at * 100) / 100, text: next }]);
  };
  useEffect(() => {
    if (step !== "time") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== " " || (e.target instanceof Element && e.target.closest("input, textarea, select, audio"))) return;
      e.preventDefault(); if (!e.repeat) mark();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });
  const nudge = (i: number, by: number) => setLines(lines.map((l, n) => (n === i ? { ...l, at: Math.max(0, Math.round((l.at + by) * 100) / 100) } : l)));

  async function save(submit: boolean) {
    if (lines.length && lines.length < words.length) { toast.error(`${words.length - lines.length} lines still have no time. Finish them, or clear the timing.`); return; }
    const sorted = lines.length ? [...lines].sort((a, b) => a.at - b.at) : null;
    const values = { plain_text: words.length ? text.trim() : null, synced_lines: sorted as never };
    setSaving(true);
    const ok = await attempt(() => mode && (status === "approved" || status === "submitted") ? proposeChange(mode.artistId, "lyrics", track.id, values)
      : supabase.from("music_lyrics").upsert({ track_id: track.id, ...values, status: !words.length ? "draft" : canPublish ? "approved" : status === "approved" || status === "submitted" ? status : submit ? "submitted" : "draft" }), (mode || (!canPublish && status !== "approved")) && submit ? "Lyrics sent for approval" : "Lyrics saved");
    setSaving(false);
    if (ok) { void client.invalidateQueries({ queryKey: ["music", "lyrics", track.id] }); onClose(); }
  }
  return (
    <Dialog open onOpenChange={(o) => { if (!o && !saving) onClose(); }}>
      <DialogContent className="flex h-[90dvh] max-w-2xl flex-col gap-0 overflow-hidden p-0" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader className="border-b border-border px-5 py-4 pr-12 text-left"><DialogTitle>Lyrics for {track.title}</DialogTitle><DialogDescription>{!canPublish ? "Lettflix checks lyrics before listeners see them." : "Saved lyrics appear as soon as the song is published."}</DialogDescription></DialogHeader>
        <div role="tablist" aria-label="Steps" className="grid grid-cols-3 gap-1 p-3">{(["words", "time", "preview"] as const).map((s, i) => <Button key={s} role="tab" aria-selected={step === s} variant={step === s ? "secondary" : "ghost"} className="h-11 px-2" disabled={!ready || (s === "time" && (!words.length || !url)) || (s === "preview" && !lines.length)} onClick={() => setStep(s)}>{i + 1}. {s === "words" ? "Words" : s === "time" ? "Timing" : "Check"}</Button>)}</div>
        {step !== "words" && url && <audio ref={audio} src={url} controls className="mx-5 h-11 shrink-0" onPlay={(e) => { e.currentTarget.playbackRate = speed; pauseOtherMedia(e.currentTarget); }} onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)} />}
        {step === "words" ? <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 pb-4">
          <label className="block text-sm">Words, one line per row<textarea className={`${area} mt-2 min-h-[40dvh]`} disabled={!ready} value={text} onChange={(e) => { setText(e.target.value); setLines([]); }} /></label>
          <label className="block text-sm">Or open an LRC file<input type="file" accept=".lrc,.txt" className={`${field} mt-2 py-2`} onChange={(e) => { const f = e.target.files?.[0]; if (f) void f.text().then((source) => { const timed = parseLrc(source)?.filter((l) => l.text); if (timed?.length) { setLines(timed); setText(timed.map((l) => l.text).join("\n")); toast.success(`${timed.length} timed lines read`); } else { setLines([]); setText(source.trim()); toast("No timing found. The words were added."); } }); }} /></label>
          {!url && <p className="text-xs text-muted-foreground">{track.audio_ready ? "Loading the song for timing…" : "Upload the song file to add timing."}</p>}
        </div> : step === "time" ? <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
          <p className="text-sm text-secondary-foreground">Play the song. Press the button or the Space key as each line begins.</p>
          <div className="sticky top-0 z-10 bg-background py-3"><p className="lyrics-line text-foreground!" aria-live="polite">{next ?? "Every line has a time."}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2"><Button className="h-12 px-6" disabled={next === undefined} onClick={mark}>Line starts now</Button><Button variant="outline" className="h-12" disabled={!lines.length} onClick={() => setLines(lines.slice(0, -1))}>Undo</Button><Button variant="ghost" className="h-12" disabled={!lines.length} onClick={() => setLines([])}>Clear timing</Button>
              <label className="flex items-center gap-2 text-sm">Speed<select className={`${field} w-24`} value={speed} onChange={(e) => { const v = Number(e.target.value); setSpeed(v); if (audio.current) audio.current.playbackRate = v; }}>{[1, 0.75, 0.5].map((v) => <option key={v} value={v}>{v}×</option>)}</select></label></div></div>
          <ol>{lines.map((l, i) => <li key={i} className="flex items-center gap-1 text-sm"><button type="button" className="h-11 w-16 text-left tabular-nums text-muted-foreground" aria-label={`Play from ${l.text}`} onClick={() => { if (audio.current) { audio.current.currentTime = l.at; void audio.current.play().catch(() => undefined); } }}>{formatDuration(l.at)}.{Math.floor((l.at % 1) * 10)}</button><span className="min-w-0 flex-1 truncate">{l.text}</span><Button variant="ghost" className="h-11 px-3" aria-label={`${l.text} earlier`} onClick={() => nudge(i, -0.1)}>−0.1</Button><Button variant="ghost" className="h-11 px-3" aria-label={`${l.text} later`} onClick={() => nudge(i, 0.1)}>+0.1</Button></li>)}</ol>
        </div> : <div className="lyrics-room mt-3 flex min-h-0 flex-1 flex-col"><TimedLyrics lines={lines} time={time} onSeek={(at) => { if (audio.current) audio.current.currentTime = at; }} /></div>}
        <div className="flex justify-end gap-2 border-t border-border px-5 py-3"><Button variant="ghost" className="h-11" disabled={saving} onClick={onClose}>Cancel</Button>{!canPublish && status !== "approved" && status !== "submitted" && <Button variant="outline" className="h-11" disabled={saving || !ready} onClick={() => void save(false)}>Save draft</Button>}<Button className="h-11" disabled={saving || !ready || (!canPublish && !words.length)} onClick={() => void save(true)}>{mode || (!canPublish && status !== "approved") ? "Submit for approval" : "Save"}</Button></div>
      </DialogContent>
    </Dialog>
  );
}
