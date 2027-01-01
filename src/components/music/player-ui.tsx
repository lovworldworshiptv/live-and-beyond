import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import * as ScrollAreaPrimitive from "@radix-ui/react-scroll-area";
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, ListMusic, MicVocal, Moon, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Volume2, VolumeX, X } from "lucide-react";
import { formatDuration } from "@/lib/music-access";
import { songArtists, useMusicCatalog } from "@/lib/music-catalog";
import * as Q from "@/lib/music-queue";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollBar } from "@/components/ui/scroll-area";
import { useBrandColor } from "@/hooks/use-brand-color";
import { playerTint } from "@/lib/player-tint";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useMusicPlayer, useMusicTime } from "./music-player";
import { Art, LikeButton, PlayPause, SongMenu } from "./song-list";
import { LyricsView, useLyrics } from "./lyrics-view";
import { useMusicLibrary } from "./use-library";
import { ArtistBiography } from "./artist-biography";

const clock = (s: number) => (s > 0 ? formatDuration(s) : "0:00");
const round = "size-11 rounded-full";

function SeekBar({ className }: { className?: string }) {
  const { seek } = useMusicPlayer();
  const { time, duration } = useMusicTime();
  const at = Math.min(time, duration);
  return <div className={cn("grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-1 text-xs tabular-nums text-muted-foreground", className)}><span>{clock(at)}</span><input type="range" min={0} max={Math.max(duration, 1)} step={1} value={at} aria-label="Seek" aria-valuetext={`${clock(at)} of ${clock(duration)}`} onChange={(e) => seek(Number(e.target.value))} className="music-range" style={{ "--at": `${duration ? (at / duration) * 100 : 0}%` } as CSSProperties} /><span className="text-right">{clock(duration)}</span></div>;
}
function ThinProgress() {
  const { time, duration } = useMusicTime();
  return <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-border"><span className="block h-full bg-foreground" style={{ width: `${duration ? Math.min(100, (time / duration) * 100) : 0}%` }} /></span>;
}
function Controls({ large, onQueue }: { large?: boolean; onQueue?: () => void }) {
  const p = useMusicPlayer();
  const repeat = p.queue.repeat;
  return (
    <div className={cn("flex items-center justify-center", large ? "music-full-controls gap-0 sm:gap-2" : "gap-1")}>
      {large && <VolumeControl />}
      <Button variant="ghost" size="icon" className={cn(round, !p.queue.shuffle && "text-muted-foreground")} aria-pressed={p.queue.shuffle} aria-label="Shuffle" onClick={() => p.edit(Q.toggleShuffle)}><Shuffle className="size-5" /></Button>
      <Button variant="ghost" size="icon" className={round} aria-label="Previous song" onClick={p.previous}><SkipBack className={cn("fill-current", large ? "size-7" : "size-5")} /></Button>
      <PlayPause className={large ? "size-16" : "size-11"} icon={large ? "size-7" : "size-5"} />
      <Button variant="ghost" size="icon" className={round} aria-label="Next song" disabled={!p.queue.next.length && repeat !== "all"} onClick={p.next}><SkipForward className={cn("fill-current", large ? "size-7" : "size-5")} /></Button>
      <Button variant="ghost" size="icon" className={cn(round, repeat === "off" && "text-muted-foreground")} aria-label={repeat === "off" ? "Repeat off" : repeat === "all" ? "Repeat all" : "Repeat this song"} onClick={p.cycleRepeat}>{repeat === "one" ? <Repeat1 className="size-5" /> : <Repeat className="size-5" />}</Button>
      {large && <QueueButton {...(onQueue ? { onClick: onQueue } : {})} />}
    </div>
  );
}
function VolumeControl() {
  const p = useMusicPlayer();
  const volume = p.muted ? 0 : Math.round(p.volume * 100);
  return <Popover>
    <PopoverTrigger asChild><Button variant="ghost" size="icon" className={round} aria-label="Volume" title="Volume">{volume === 0 ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}</Button></PopoverTrigger>
    <PopoverContent side="top" sideOffset={12} className="music-volume-popover z-[80] flex w-16 flex-col items-center gap-3 rounded-full px-3 py-4" aria-label="Volume controls">
      <span className="text-xs tabular-nums text-muted-foreground">{volume}%</span>
      <input type="range" min={0} max={100} step={1} value={volume} aria-label="Playback volume" aria-orientation="vertical" aria-valuetext={`${volume}%`} onChange={(e) => p.setVolume(Number(e.target.value) / 100)} className="music-volume-vertical" style={{ "--at": `${volume}%` } as CSSProperties} />
      <Button variant="ghost" size="icon" className="size-9 rounded-full" aria-label={p.muted ? "Unmute" : "Mute"} onClick={p.toggleMute}>{p.muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}</Button>
    </PopoverContent>
  </Popover>;
}
function SleepMenuItems() {
  const { sleep, setSleep } = useMusicPlayer();
  return <DropdownMenuSub>
    <DropdownMenuSubTrigger className="min-h-11 gap-2"><Moon className={cn("size-4", sleep && "fill-current")} />Sleep timer{sleep && <span className="ml-auto text-xs text-muted-foreground">{sleep === "song" ? "End of song" : `${sleep.minutes} min`}</span>}</DropdownMenuSubTrigger>
    <DropdownMenuSubContent className="z-[90] w-44 [&_[role=menuitem]]:min-h-11">
      {[5, 15, 30, 45, 60].map((m) => <DropdownMenuItem key={m} onSelect={() => setSleep({ until: Date.now() + m * 60_000, minutes: m })}>{m} minutes</DropdownMenuItem>)}
      <DropdownMenuItem onSelect={() => setSleep("song")}>End of song</DropdownMenuItem>
      {sleep && <DropdownMenuItem onSelect={() => setSleep(null)}>Turn off</DropdownMenuItem>}
    </DropdownMenuSubContent>
  </DropdownMenuSub>;
}
function SleepMenu() {
  const { sleep, setSleep } = useMusicPlayer();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className={cn(round, !sleep && "text-muted-foreground")} aria-label={!sleep ? "Sleep timer" : sleep === "song" ? "Sleep timer: end of song" : `Sleep timer: ${sleep.minutes} minutes`}><Moon className={cn("size-5", sleep && "fill-current")} /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="z-[80] w-52 [&_[role=menuitem]]:min-h-11">
        {[5, 15, 30, 45, 60].map((m) => <DropdownMenuItem key={m} onSelect={() => setSleep({ until: Date.now() + m * 60_000, minutes: m })}>{m} minutes</DropdownMenuItem>)}
        <DropdownMenuItem onSelect={() => setSleep("song")}>End of song</DropdownMenuItem>
        {sleep && <DropdownMenuItem onSelect={() => setSleep(null)}>Turn off</DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
/** On large screens closing a panel leaves the page; on phones it returns to the full player. */
const rest = () => (window.matchMedia("(min-width: 1024px)").matches ? null : ("now" as const));
function LyricsButton({ fullPage = false }: { fullPage?: boolean }) {
  const { panel, setPanel, queue } = useMusicPlayer();
  const lyrics = useLyrics(queue.current?.song.id);
  const none = !lyrics.isPending && !lyrics.isError && !lyrics.data;
  return <Button variant="ghost" size={fullPage ? "default" : "icon"} className={cn(fullPage ? "h-11 gap-2 rounded-full px-3" : round, panel !== "lyrics" && "text-muted-foreground")} title={none ? "No lyrics for this song yet" : "View lyrics"} aria-pressed={panel === "lyrics"} aria-label="Lyrics" onClick={() => setPanel(panel === "lyrics" ? (fullPage ? "now" : rest()) : "lyrics")}><MicVocal className="size-5" />{fullPage && "Lyrics"}</Button>;
}
function QueueButton({ onClick }: { onClick?: () => void }) {
  const { panel, setPanel } = useMusicPlayer();
  return <Button variant="ghost" size="icon" className={cn(round, panel !== "queue" && "text-muted-foreground")} aria-pressed={panel === "queue"} aria-label="Queue" onClick={onClick ?? (() => setPanel(panel === "queue" ? rest() : "queue"))}><ListMusic className="size-5" /></Button>;
}
/** Says plainly when a tap or another try is needed. */
function Notice({ className }: { className?: string }) {
  const { status, problem, preview } = useMusicPlayer();
  const text = status === "blocked" ? "Tap play to start" : status === "error" ? `${problem} Tap play to try again.` : preview ? "30-second preview" : null;
  return text ? <span role={status === "error" ? "alert" : "status"} className={cn("block text-xs text-secondary-foreground", className)}>{text}</span> : null;
}

function QueueView({ inline = false }: { inline?: boolean }) {
  const p = useMusicPlayer();
  const { queue } = p;
  const drag = useRef<number | null>(null);
  const songLine = (i: Q.QueueItem) => <><Art src={i.song.cover} className="size-11" /><span className="min-w-0"><span className="block truncate text-sm font-medium">{i.song.title}</span><span className="block truncate text-xs text-muted-foreground">{songArtists(i.song)}</span></span></>;
  return (
    <div className={inline ? "min-w-0" : "min-h-0 flex-1 overflow-y-auto px-4 pb-8"}>
      {!inline && queue.current && <><h3 className="mb-2 mt-4 text-sm font-semibold">Now playing</h3><div className="flex items-center gap-3 px-1">{songLine(queue.current)}</div></>}
      <div className="mb-1 mt-6 flex items-center justify-between"><h3 className={inline ? "type-section" : "text-sm font-semibold"}>{inline ? "Up next" : "Next"}</h3>{queue.next.length > 0 && <Button variant="ghost" className="h-11" onClick={() => p.edit(Q.clearQueue)}>Clear</Button>}</div>
      {queue.next.length ? <ol>{queue.next.map((i, n) => (
        <li key={i.key} draggable onDragStart={() => { drag.current = n; }} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag.current !== null) p.edit((q) => Q.moveInQueue(q, drag.current!, n)); drag.current = null; }} className="flex items-center">
          <button type="button" className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-md px-1 text-left hover:bg-elevated" aria-label={`Play ${i.song.title}`} onClick={() => p.jump(i.key)}>{songLine(i)}{i.source === "autoplay" && <span className="ml-auto shrink-0 text-xs text-muted-foreground">Autoplay</span>}</button>
          <Button variant="ghost" size="icon" className="size-11" disabled={n === 0} aria-label={`Move ${i.song.title} up`} onClick={() => p.edit((q) => Q.moveInQueue(q, n, n - 1))}><ArrowUp /></Button>
          <Button variant="ghost" size="icon" className="size-11" disabled={n === queue.next.length - 1} aria-label={`Move ${i.song.title} down`} onClick={() => p.edit((q) => Q.moveInQueue(q, n, n + 1))}><ArrowDown /></Button>
          <Button variant="ghost" size="icon" className="size-11" aria-label={`Remove ${i.song.title}`} onClick={() => p.edit((q) => Q.removeFromQueue(q, i.key))}><X /></Button>
        </li>))}</ol> : <p className="py-3 text-sm text-muted-foreground">Nothing queued.</p>}
      <label className="mt-5 flex min-h-11 items-center justify-between gap-4 text-sm"><span>Autoplay<span className="block text-xs text-muted-foreground">Keep playing similar songs</span></span><Switch checked={p.autoplay} onCheckedChange={p.setAutoplay} /></label>
      {!inline && queue.history.length > 0 && <><h3 className="mb-2 mt-6 text-sm font-semibold">History</h3><ol>{[...queue.history].reverse().slice(0, 20).map((i) => <li key={i.key}><button type="button" className="flex min-h-14 w-full min-w-0 items-center gap-3 rounded-md px-1 text-left hover:bg-elevated" aria-label={`Play ${i.song.title} again`} onClick={() => { p.edit((q) => ({ ...q, next: [{ ...i, key: `${i.key}+` }, ...q.next] })); p.jump(`${i.key}+`); }}>{songLine(i)}</button></li>)}</ol></>}
    </div>
  );
}

function FullPlayer({ onMinimize, tint }: { onMinimize: () => void; tint: CSSProperties }) {
  const p = useMusicPlayer();
  const song = p.queue.current?.song;
  const { catalog } = useMusicCatalog();
  const artist = catalog?.artists.find((a) => a.id === song?.artistId);
  const upcoming = useRef<HTMLElement | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  if (!song) return null;
  return (
    <DialogPrimitive.Root open onOpenChange={(open) => { if (!open) onMinimize(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content aria-describedby={undefined} data-full-player style={tint} className="music-tint fixed inset-0 z-[70] flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom-8"
          onTouchStart={(e) => { const t = e.touches[0]; const scroller = (e.target as Element).closest("[data-lyrics-scroll], [data-radix-scroll-area-viewport], .overflow-y-auto, input"); touch.current = t && !scroller ? { x: t.clientX, y: t.clientY } : null; }}
          onTouchEnd={(e) => { const from = touch.current, t = e.changedTouches[0]; touch.current = null; if (!from || !t) return; const x = t.clientX - from.x, y = t.clientY - from.y; if (y > 90 && y > Math.abs(x)) onMinimize(); else if (p.panel === "now" && Math.abs(x) > 70 && Math.abs(x) > Math.abs(y)) { if (x < 0) { if (p.queue.next.length) p.next(); } else p.previous(); } }}>
          <div className="flex h-14 shrink-0 items-center justify-between px-3">
            <Button variant="ghost" size="icon" className={round} aria-label="Minimize to mini player" onClick={onMinimize}><ChevronDown className="!size-6" /></Button>
            <DialogPrimitive.Title className="text-sm font-medium">{p.panel === "lyrics" ? "Lyrics" : "Now playing"}</DialogPrimitive.Title>
            <SongMenu song={song} extraItems={<SleepMenuItems />} onLyrics={() => p.setPanel(p.panel === "lyrics" ? "now" : "lyrics")} />
          </div>
          <ScrollAreaPrimitive.Root type="always" className="music-full-scroll relative min-h-0 flex-1 overflow-hidden">
          <ScrollAreaPrimitive.Viewport className="h-full w-full" aria-label="Full player content">
          <div className="music-full-body">
          <div className="music-full-art">{p.panel === "lyrics" ? <div className="flex h-[min(55vh,480px)] min-h-72 flex-col"><LyricsView /></div> : <Art src={song.cover} alt={`${song.title} cover`} className="music-full-cover aspect-square w-full rounded-2xl" />}</div>
          <div className="music-full-art music-full-details">
            <div className="music-full-song flex items-center gap-2"><div className="min-w-0 flex-1"><div className="truncate text-xl font-semibold">{song.title}</div><Link to="/music/artist/$slug" params={{ slug: song.artistSlug }} onClick={onMinimize} className="block truncate py-1 text-secondary-foreground">{songArtists(song)}</Link><Notice /></div><LikeButton song={song} /></div>
          </div>
          <div className="mx-auto w-full max-w-md px-5 pb-4">
            <SeekBar className="mt-2" />
            <div className="mt-3"><Controls large onQueue={() => { upcoming.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" }); upcoming.current?.focus({ preventScroll: true }); }} /></div>
          </div>
          <section ref={upcoming} tabIndex={-1} aria-label="Upcoming songs" className="music-full-upcoming"><QueueView inline /></section>
          {artist && <div className="music-full-biography"><ArtistBiography key={artist.id} artist={artist} onNavigate={onMinimize} /></div>}
          </div>
          </ScrollAreaPrimitive.Viewport>
          <ScrollBar className="music-player-scrollbar" />
          </ScrollAreaPrimitive.Root>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function SidePanel({ tint }: { tint: CSSProperties }) {
  const p = useMusicPlayer();
  return (
    <aside aria-label={p.panel === "queue" ? "Queue" : "Lyrics"} style={tint} className="music-tint music-panel flex flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between pl-4 pr-2"><h2 className="font-semibold">{p.panel === "queue" ? "Queue" : "Lyrics"}</h2><Button variant="ghost" size="icon" className={round} aria-label="Close panel" onClick={() => p.setPanel(null)}><X /></Button></div>
      {p.panel === "queue" ? <QueueView /> : <LyricsView />}
    </aside>
  );
}
function Keyboard() {
  const p = useMusicPlayer();
  const { toggle } = useMusicLibrary();
  const inMusic = useRouterState({ select: (s) => /^\/music(\/|$)/.test(s.location.pathname) });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || t?.closest("input, textarea, select, [contenteditable=true], [role=menu], [role=listbox], [role=slider], [data-player-hotkeys=off]")) return;
      // Off the music pages these keys belong to the page itself.
      if (!inMusic && p.status !== "playing" && !p.panel) return;
      const song = p.queue.current?.song;
      if (e.key === " " && !t?.closest("button, a, [role=button], [role=tab], [role=switch], video")) p.toggle();
      else if (e.key === "ArrowRight" && !t?.closest("[role=tab], video")) p.seek((p.audio.current?.currentTime ?? 0) + 10);
      else if (e.key === "ArrowLeft" && !t?.closest("[role=tab], video")) p.seek((p.audio.current?.currentTime ?? 0) - 10);
      else if (e.key.toLowerCase() === "m") p.toggleMute();
      else if (e.key.toLowerCase() === "l" && song) void toggle("track", song.id);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  return null;
}

/**
 * Three sizes, one arrow: down makes the player smaller (full page, mini, smallest), up brings it back.
 * Tapping the mini bar opens the full page; its controls keep their own actions.
 */
export function MusicPlayerUi() {
  const p = useMusicPlayer();
  const desktop = useMediaQuery("(min-width: 1024px)");
  const [tuckedSong, setTuckedSong] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const swipe = useRef<number | null>(null);
  const song = p.queue.current?.song;
  const tint = playerTint(useBrandColor(song?.cover ?? undefined)) as CSSProperties;
  if (!p.visible || !song) return null;
  const smallest = tuckedSong === song.id;
  const expand = () => { setTuckedSong(null); setFull(true); p.setPanel("now"); };
  const minimize = () => { setFull(false); p.setPanel(null); };
  const tuck = () => { minimize(); setTuckedSong(song.id); };
  if (smallest && !p.panel) return <><Keyboard /><section data-music-player data-player-mode="smallest" style={tint} aria-label="Smallest music player" className="music-tint music-player-smallest"><button type="button" aria-label={`Show mini player: ${song.title}`} onClick={() => setTuckedSong(null)} className="flex min-h-11 min-w-0 items-center gap-2 pl-1 pr-3"><Art src={song.cover} round className="size-9" /><span className="max-w-40 truncate text-xs font-medium">{song.title}</span><ChevronUp className="size-6 shrink-0" /></button><PlayPause className="size-11" icon="size-5" /></section></>;
  return (
    <>
      <Keyboard />
      <section data-music-player data-player-mode="mini" style={tint} className="music-tint cursor-pointer" aria-label="Music player" onClick={(e) => {
        const target = e.target instanceof Element ? e.target : null;
        if (target && e.currentTarget.contains(target) && !target.closest("button, a, input, [role=button], [role=slider], [role=menu]")) expand();
      }}>
        <div className="relative grid h-16 grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center touch-none gap-1 pl-3 pr-2 lg:hidden" onTouchStart={(e) => { swipe.current = e.touches[0]?.clientY ?? null; }} onTouchEnd={(e) => { const from = swipe.current, to = e.changedTouches[0]; swipe.current = null; if (from !== null && to && to.clientY - from > 40) tuck(); }}>
          <ThinProgress />
          <button type="button" className="flex h-full min-w-0 items-center gap-3 text-left" aria-label={`Open player: ${song.title} by ${songArtists(song)}`} onClick={expand}><Art src={song.cover} className="size-11" /><span className="min-w-0"><span className="block truncate text-sm font-medium">{song.title}</span>{p.status === "blocked" || p.status === "error" || p.preview ? <Notice className="truncate" /> : <span className="block truncate text-xs text-muted-foreground">{songArtists(song)}</span>}</span></button>
          <PlayPause className="size-11" icon="size-5" />
          {p.status === "playing" || p.status === "loading" ? <Button variant="ghost" size="icon" className={round} aria-label="Next song" disabled={!p.queue.next.length && p.queue.repeat !== "all"} onClick={p.next}><SkipForward className="size-5 fill-current" /></Button> : <Button variant="ghost" size="icon" className={round} aria-label="Close music player" onClick={p.close}><X className="size-5" /></Button>}
          <Button variant="ghost" size="icon" className={round} aria-label="Use smallest player" title="Smallest player" onClick={tuck}><ChevronDown className="!size-6" /></Button>
        </div>
        <div className="hidden h-[88px] grid-cols-[minmax(0,1fr)_minmax(0,36rem)_minmax(0,1fr)] items-center gap-4 px-4 lg:grid">
          <div className="flex min-w-0 items-center gap-3"><button type="button" aria-label={`Open player: ${song.title} by ${songArtists(song)}`} onClick={expand} className="shrink-0 cursor-pointer rounded-md"><Art src={song.cover} className="size-14" /></button><div className="min-w-0"><button type="button" tabIndex={-1} aria-hidden="true" onClick={expand} className="block max-w-full cursor-pointer truncate text-left text-sm font-medium hover:underline">{song.title}</button><Link to="/music/artist/$slug" params={{ slug: song.artistSlug }} className="block truncate text-xs text-muted-foreground hover:text-foreground">{songArtists(song)}</Link><Notice className="truncate" /></div><LikeButton song={song} /></div>
          <div><Controls /><SeekBar /></div>
          <div className="flex items-center justify-end">
            <LyricsButton /><QueueButton /><SleepMenu />
            <Button variant="ghost" size="icon" className={round} aria-label={p.muted ? "Unmute" : "Mute"} onClick={p.toggleMute}>{p.muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}</Button>
            <input type="range" min={0} max={100} value={p.muted ? 0 : Math.round(p.volume * 100)} aria-label="Volume" onChange={(e) => p.setVolume(Number(e.target.value) / 100)} className="music-range max-w-24" style={{ "--at": `${p.muted ? 0 : p.volume * 100}%` } as CSSProperties} />
            <Button variant="ghost" size="icon" className={round} aria-label="Use smallest player" title="Smallest player" onClick={tuck}><ChevronDown className="!size-6" /></Button>
            <Button variant="ghost" size="icon" className={round} aria-label="Close music player" onClick={p.close}><X className="size-5" /></Button>
          </div>
        </div>
      </section>
      {p.panel && (full || !desktop ? <FullPlayer onMinimize={minimize} tint={tint} /> : <SidePanel tint={tint} />)}
    </>
  );
}
