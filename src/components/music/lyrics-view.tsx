import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useAuth } from "@/hooks/use-auth";
import { usePlanOffer } from "@/components/billing/premium-gate";
import { supabase } from "@/integrations/supabase/client";
import { lineAt, plainLines, readTimed, type TimedLine } from "@/lib/music-lyrics";
import { Button } from "@/components/ui/button";
import { useMusicPlayer, useMusicTime } from "./music-player";

export function useLyrics(songId: string | undefined) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["music", "lyrics", songId, user?.id ?? null], meta: { persist: false }, enabled: !!songId, staleTime: 300_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("music_lyrics").select("plain_text, synced_lines, status").eq("track_id", songId!).eq("status", "approved").maybeSingle();
      if (error) throw new Error(error.message);
      return data && { text: data.plain_text ?? "", timed: readTimed(data.synced_lines) };
    },
  });
}

/** Timed lines that follow a clock. Scrolling by hand pauses the movement until the listener asks for it back. */
export function TimedLyrics({ lines, time, onSeek }: { lines: TimedLine[]; time: number; onSeek: (at: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [following, setFollowing] = useState(true);
  const now = lineAt(lines, time);
  useEffect(() => {
    const el = box.current;
    if (!el || !following) return;
    const line = el.querySelector<HTMLElement>(`[data-line="${Math.max(now, 0)}"]`);
    if (!line) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ top: line.offsetTop - el.clientHeight * 0.32, behavior: reduced ? "instant" : "smooth" });
  }, [following, now]);
  return (
    <div className="relative min-h-0 flex-1">
      <div ref={box} data-lyrics-scroll className="scrollbar-none relative h-full overflow-y-auto px-6 pb-[45vh] pt-8 lg:pb-[40vh]" onWheel={() => setFollowing(false)} onTouchMove={() => setFollowing(false)} onKeyDown={(e) => { if (["ArrowUp", "ArrowDown", "PageUp", "PageDown"].includes(e.key)) setFollowing(false); }}>
        {lines.map((l, i) => l.text ? <button key={i} type="button" data-line={i} aria-current={i === now || undefined} className="lyrics-line" onClick={() => { onSeek(l.at); setFollowing(true); }}>{l.text}</button> : <span key={i} data-line={i} aria-hidden="true" className="lyrics-line">♪</span>)}
      </div>
      {!following && <Button type="button" className="absolute bottom-6 left-1/2 h-11 -translate-x-1/2 rounded-full bg-foreground text-background hover:bg-foreground/90" onClick={() => setFollowing(true)}>Back to current line</Button>}
    </div>
  );
}

export function LyricsView() {
  const { queue, seek, preview } = useMusicPlayer();
  const { time } = useMusicTime();
  const song = queue.current?.song;
  const lyrics = useLyrics(song?.id);
  const { offer, mine } = usePlanOffer();
  const [mode, setMode] = useState<"synced" | "still">("synced");
  const synced = !!lyrics.data?.timed?.length && !preview;
  if (!song) return null;
  // The database refuses lyrics without a plan; an empty answer then means "locked", not "none written".
  if (offer?.open && mine?.plan !== "paid" && mine?.plan !== "trial" && lyrics.isSuccess && !lyrics.data) return (
    <div role="region" aria-label={`Lyrics for ${song.title}`} className="flex min-h-0 flex-1 flex-col items-start gap-4 p-8"><p className="text-lg font-semibold">Lyrics are Premium</p><p className="text-secondary-foreground">Follow the words with a Lettflix plan or your free trial.</p><Button asChild className="h-11"><Link to="/pricing">See plans</Link></Button></div>
  );
  return (
    <div className="lyrics-room flex min-h-0 flex-1 flex-col" aria-label={`Lyrics for ${song.title}`} role="region">
      {song.cover && <img src={song.cover} alt="" aria-hidden="true" className="lyrics-light" />}
      {lyrics.data && <div className="relative z-10 flex shrink-0 flex-wrap items-center gap-2 px-6 pt-3">
        <div role="group" aria-label="Lyrics display" className="flex rounded-full bg-surface p-1">
          <Button variant={mode === "synced" && synced ? "secondary" : "ghost"} className="h-11 rounded-full px-4" aria-pressed={mode === "synced" && synced} disabled={!synced} onClick={() => setMode("synced")}>Synced lyrics</Button>
          <Button variant={mode === "still" || !synced ? "secondary" : "ghost"} className="h-11 rounded-full px-4" aria-pressed={mode === "still" || !synced} onClick={() => setMode("still")}>Still lyrics</Button>
        </div>
        {!synced && <p className="text-xs text-secondary-foreground">{preview ? "Synced lyrics are available during full-song playback." : "Synced lyrics haven't been added for this song."}</p>}
      </div>}
      {lyrics.isPending ? <p className="p-8 text-secondary-foreground">Loading lyrics…</p>
        : lyrics.isError ? <div className="p-8"><p>The lyrics didn't load.</p><Button variant="outline" className="mt-4 h-11" onClick={() => void lyrics.refetch()}>Try again</Button></div>
          // A preview clip starts part-way through, so timings would point at the wrong words.
          : lyrics.data?.timed && synced && mode === "synced" ? <TimedLyrics key={song.id} lines={lyrics.data.timed} time={time} onSeek={seek} />
            : lyrics.data?.text || lyrics.data?.timed ? <div className="scrollbar-none min-h-0 flex-1 overflow-y-auto px-6 py-8">{(lyrics.data.text ? plainLines(lyrics.data.text) : lyrics.data.timed!.map((l) => l.text)).map((l, i) => <p key={i} className="lyrics-line text-foreground!">{l}</p>)}</div>
              : <p className="p-8 text-secondary-foreground">No lyrics for this song yet.</p>}
    </div>
  );
}
