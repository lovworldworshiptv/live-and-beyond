import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { useRadio } from "@/components/radio-player";
import { pauseOtherMedia, registerMediaElement } from "@/lib/media-playback";
import { claimMediaSession, ownsMediaSession, releaseMediaSession } from "@/lib/media-session-owner";
import { getMusicAccess, getMusicPlayback, recordMusicPlay } from "@/lib/music.functions";
import { songArtists, useMusicCatalog, type MusicSong } from "@/lib/music-catalog";
import { blockedIn } from "@/lib/music-access";
import { loadOfflineSong, removeOfflineSong } from "@/lib/music-offline";
import * as Q from "@/lib/music-queue";

export type PlayerStatus = "paused" | "loading" | "playing" | "blocked" | "error";
export type PlayerPanel = "now" | "queue" | "lyrics" | null;
export type SleepTimer = { until: number; minutes: number } | "song" | null;
type Player = {
  queue: Q.QueueState; status: PlayerStatus; preview: boolean; problem: string | null; fullAccess: boolean; visible: boolean;
  panel: PlayerPanel; setPanel: (panel: PlayerPanel) => void; autoplay: boolean; setAutoplay: (on: boolean) => void; sleep: SleepTimer; setSleep: (timer: SleepTimer) => void;
  volume: number; muted: boolean; setVolume: (volume: number) => void; toggleMute: () => void;
  play: (songs: MusicSong[], index: number, source: Q.PlaySource, shuffle?: boolean) => void; toggle: () => void; next: () => void; previous: () => void; seek: (seconds: number) => void;
  playNext: (song: MusicSong) => void; addToQueue: (song: MusicSong) => void; edit: (change: (q: Q.QueueState) => Q.QueueState) => void; jump: (key: string) => void; cycleRepeat: () => void; close: () => void;
  audio: RefObject<HTMLAudioElement | null>;
};
const Ctx = createContext<Player | null>(null);
export function useMusicPlayer() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useMusicPlayer must be used within MusicPlayerProvider");
  return ctx;
}

/** Playback clock, kept outside React context so only the parts that show time re-render. */
export function useMusicTime() {
  const { audio, queue } = useMusicPlayer();
  const subscribe = useCallback((notify: () => void) => {
    const el = audio.current;
    const events = ["timeupdate", "seeking", "seeked", "durationchange", "emptied"];
    events.forEach((e) => el?.addEventListener(e, notify));
    return () => events.forEach((e) => el?.removeEventListener(e, notify));
  }, [audio]);
  const time = useSyncExternalStore(subscribe, () => Math.floor((audio.current?.currentTime ?? 0) * 5) / 5, () => 0);
  const length = useSyncExternalStore(subscribe, () => (Number.isFinite(audio.current?.duration) ? audio.current!.duration : 0), () => 0);
  return { time, duration: length || queue.current?.song.duration || 0 };
}

const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
/** The server said no: this listener can't hear the song, so the next one plays instead. */
class CannotHear extends Error { constructor(readonly songId: string, message: string) { super(message); } }
const INTENT = "lettflix.music-intent";
const storageKey = (userId: string) => `lettflix.music-player.${userId}`;
type Saved = { queue: Q.QueueState; at: number; autoplay: boolean; recent: string[] };

export function MusicPlayerProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id ?? null;
  const radio = useRadio();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const openPlayback = useServerFn(getMusicPlayback);
  const readAccess = useServerFn(getMusicAccess);
  const recordPlay = useServerFn(recordMusicPlay);

  const audio = useRef<HTMLAudioElement | null>(null);
  const [queue, setQueueState] = useState<Q.QueueState>(Q.EMPTY_QUEUE);
  const queueRef = useRef(queue);
  const [status, setStatus] = useState<PlayerStatus>("paused");
  const [problem, setProblem] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [panel, setPanel] = useState<PlayerPanel>(null);
  const [autoplay, setAutoplay] = useState(true);
  const [sleep, setSleep] = useState<SleepTimer>(null);
  const [volume, setVolumeState] = useState(1);
  const [muted, setMuted] = useState(false);
  const request = useRef(0);
  const loadedKey = useRef<string | null>(null);
  const resumeAt = useRef(0);
  const recent = useRef<string[]>([]);
  const links = useRef(new Map<string, { url: string; preview: boolean; until: number }>());
  const offlineUrls = useRef(new Set<string>());
  const listen = useRef<{ session: string | null; seconds: number; last: number }>({ session: null, seconds: 0, last: 0 });
  const offered = useRef(false);
  const failures = useRef(0);
  const refused = useRef(new Set<string>());
  /** The queue entry that already had its one fresh link. */
  const retried = useRef<string | null>(null);
  const startedAt = useRef(0);
  /** From asking for a song until it sounds. A file that fails here leaves the element paused, though nobody paused it. */
  const opening = useRef(false);
  const loadFailed = useRef<(at: number) => void>(() => undefined);

  const setQueue = useCallback((next: Q.QueueState) => { queueRef.current = next; setQueueState(next); }, []);
  const inMusic = pathname === "/music" || pathname.startsWith("/music/");
  const { catalog } = useMusicCatalog(inMusic || !!queue.current);
  const access = useQuery({ queryKey: ["music", "access", userId], meta: { persist: false }, enabled: !!userId && (inMusic || !!queue.current), staleTime: 60_000, queryFn: () => readAccess() });
  const fullAccess = access.data?.fullAccess === true;
  const heard = access.data;
  const unplayable = useCallback((song: MusicSong) => refused.current.has(song.id) || !heard || (!heard.everywhere && blockedIn(song.blocked, heard.country)), [heard]);

  const linkFor = useCallback(async (song: MusicSong) => {
    const known = links.current.get(song.id);
    if (known && known.until > Date.now() + song.duration * 1000) return known;
    if (userId) {
      if (song.download) {
        const cached = await loadOfflineSong(userId, song.id);
        if (cached) {
          const url = URL.createObjectURL(cached);
          offlineUrls.current.add(url);
          const link = { url, preview: false, until: Number.MAX_SAFE_INTEGER };
          links.current.set(song.id, link);
          return link;
        }
      } else {
        void removeOfflineSong(userId, song.id);
      }
    }
    const result = await openPlayback({ data: { trackId: song.id } });
    if (result.mode === "none" && result.reason === "sign_in") throw new Error("Sign in to play music.");
    if (result.mode === "none") { refused.current.add(song.id); throw new CannotHear(song.id, `“${song.title}” isn't available ${result.reason === "country" ? "in your country" : "right now"}.`); }
    refused.current.delete(song.id);
    // Server links last the song plus an hour; refresh ours well before that.
    const link = { url: result.url, preview: result.mode === "preview", until: Date.now() + (song.duration + 3000) * 1000 };
    links.current.set(song.id, link);
    return link;
  }, [openPlayback, userId]);

  const begin = useCallback((el: HTMLAudioElement, token: number) => {
    // Never retried muted: silent music is worse than a clear "tap to play".
    void el.play().catch((error: unknown) => {
      if (token !== request.current) return;
      const name = error instanceof Error ? error.name : "";
      if (name === "AbortError" || name === "NotSupportedError") return; // the audio element reports a bad file itself
      if (name === "NotAllowedError") setStatus("blocked");
      else { setStatus("error"); setProblem("This song couldn't play."); }
    });
  }, []);

  /** Loads the current song. With a link already fetched this is synchronous, so it also works on a locked phone. */
  const start = useCallback(function load(at = 0) {
    const el = audio.current, current = queueRef.current.current;
    if (!el || !current) return;
    const token = ++request.current;
    setStatus("loading"); setProblem(null);
    radio.stop();
    startedAt.current = at; opening.current = true;
    const skip = (message: string) => {
      retried.current = null;
      const after = Q.skipFailed(queueRef.current, failures.current);
      failures.current = after.failures;
      if (!after.stop) { toast(message, { id: "music-skip", description: "Playing the next song." }); setQueue(after.queue); load(); return; }
      const why = failures.current >= Q.MAX_FAILURES ? "Three songs in a row couldn't play. Choose another song." : message;
      toast(why, { id: "music-skip", description: undefined });
      el.pause(); setStatus("error"); setProblem(why);
      failures.current = 0;
    };
    loadFailed.current = (from) => {
      const step = Q.afterLoadError(navigator.onLine, retried.current === current.key);
      links.current.delete(current.song.id);
      if (step === "wait") { request.current++; el.pause(); setStatus("error"); setProblem("You're offline. Reconnect first."); return; }
      if (step === "retry") { retried.current = current.key; load(from); return; }
      refused.current.add(current.song.id);
      skip(`“${current.song.title}” couldn't load.`);
    };
    const go = (link: { url: string; preview: boolean }) => {
      if (token !== request.current) return;
      loadedKey.current = current.key;
      listen.current = { session: null, seconds: 0, last: at };
      setPreview(link.preview);
      el.src = link.url;
      if (at > 0) el.addEventListener("loadedmetadata", () => { if (token === request.current) el.currentTime = Math.min(at, Math.max(0, el.duration - 1)); }, { once: true });
      begin(el, token);
      if (!link.preview) void recordPlay({ data: { trackId: current.song.id, source: current.source } }).then((r) => {
        if (token === request.current) listen.current = { session: r.sessionId, seconds: 0, last: el.currentTime };
      }).catch(() => { /* counting never interrupts listening */ });
    };
    const known = links.current.get(current.song.id);
    if (known && known.until > Date.now() + current.song.duration * 1000) { go(known); return; }
    el.pause();
    linkFor(current.song).then(go, (error: unknown) => {
      if (token !== request.current) return;
      if (error instanceof CannotHear) skip(error.message);
      else if (error instanceof Error && error.message.startsWith("Sign in")) { setStatus("error"); setProblem(error.message); }
      else loadFailed.current(at);
    });
  }, [begin, linkFor, radio, recordPlay, setQueue]);

  const unlock = () => {
    const el = audio.current;
    // iPhone only allows sound that starts inside the tap, before the song's address has arrived.
    if (el && !el.src) { el.src = SILENCE; void el.play().catch(() => undefined); }
  };

  const play = useCallback((songs: MusicSong[], index: number, source: Q.PlaySource, shuffle?: boolean) => {
    const song = songs[index];
    if (!song) return;
    if (!userId) {
      try { sessionStorage.setItem(INTENT, JSON.stringify({ songId: song.id, ids: songs.map((s) => s.id), source })); } catch { /* sign-in still works */ }
      void navigate({ to: "/auth", search: { redirect: window.location.pathname } });
      return;
    }
    unlock();
    failures.current = 0; retried.current = null;
    setQueue(Q.startQueue(queueRef.current, songs, index, source, shuffle));
    start();
  }, [navigate, setQueue, start, userId]);

  const toggle = useCallback(() => {
    const el = audio.current, current = queueRef.current.current;
    if (!el || !current) return;
    if (loadedKey.current !== current.key) { unlock(); start(resumeAt.current); resumeAt.current = 0; return; }
    if (status === "error") { links.current.delete(current.song.id); retried.current = null; start(el.currentTime || startedAt.current); return; }
    if (el.paused) { radio.stop(); begin(el, request.current); } else { opening.current = false; el.pause(); }
  }, [begin, radio, start, status]);

  const stopAtEnd = useCallback(() => { loadedKey.current = null; resumeAt.current = 0; audio.current?.pause(); setStatus("paused"); }, []);
  const move = useCallback((ended: boolean) => {
    const before = queueRef.current;
    if (!before.current) return;
    recent.current = [...recent.current.filter((id) => id !== before.current!.song.id), before.current.song.id].slice(-50);
    const after = Q.advance(before, ended);
    if (!after.current) { stopAtEnd(); return; } // keep the last song on the bar
    if (after === before && audio.current && loadedKey.current === before.current.key) {
      audio.current.currentTime = 0; begin(audio.current, request.current);
      if (!preview) void recordPlay({ data: { trackId: before.current.song.id, source: before.current.source } }).then((r) => { listen.current = { session: r.sessionId, seconds: 0, last: audio.current?.currentTime ?? 0 }; }).catch(() => undefined);
      return;
    }
    setQueue(after); start();
  }, [begin, preview, recordPlay, setQueue, start, stopAtEnd]);
  const next = useCallback(() => move(false), [move]);
  const seek = useCallback((seconds: number) => {
    const el = audio.current;
    if (!el) return;
    if (loadedKey.current !== queueRef.current.current?.key) { resumeAt.current = Math.max(0, seconds); return; }
    el.currentTime = Math.min(Math.max(0, seconds), Number.isFinite(el.duration) ? el.duration : seconds);
  }, []);
  const previous = useCallback(() => {
    if ((audio.current?.currentTime ?? 0) > 4 || !queueRef.current.history.length) { seek(0); return; }
    setQueue(Q.goBack(queueRef.current)); start();
  }, [seek, setQueue, start]);
  const close = useCallback(() => {
    request.current++;
    const el = audio.current;
    if (el) { el.pause(); el.removeAttribute("src"); el.load(); }
    loadedKey.current = null; setPanel(null); setSleep(null); setStatus("paused");
    setQueue({ ...Q.EMPTY_QUEUE, shuffle: queueRef.current.shuffle, repeat: queueRef.current.repeat });
    releaseMediaSession("music");
  }, [setQueue]);
  const edit = useCallback((change: (q: Q.QueueState) => Q.QueueState) => setQueue(change(queueRef.current)), [setQueue]);
  const queueSong = useCallback((song: MusicSong, how: typeof Q.playNext, message: string) => {
    if (!userId || !queueRef.current.current) { play([song], 0, "other"); return; }
    setQueue(how({ ...queueRef.current, next: queueRef.current.next.filter((n) => n.source !== "autoplay") }, song)); toast.success(message);
  }, [play, setQueue, userId]);

  useEffect(() => (audio.current ? registerMediaElement(audio.current) : undefined), []);
  useEffect(() => { if (audio.current) audio.current.volume = volume; }, [volume]);

  // Each account keeps its own queue. A refresh brings it back without starting sound.
  const restoredFor = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (authLoading || restoredFor.current === userId) return;
    if (restoredFor.current) close();
    for (const u of offlineUrls.current) URL.revokeObjectURL(u);
    offlineUrls.current.clear();
    restoredFor.current = userId; links.current.clear(); refused.current.clear(); failures.current = 0; recent.current = [];
    if (!userId) return;
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey(userId)) ?? "null") as Saved | null;
      if (saved?.queue?.current && Array.isArray(saved.queue.next)) { setQueue(saved.queue); resumeAt.current = saved.at || 0; setAutoplay(saved.autoplay !== false); recent.current = saved.recent ?? []; }
    } catch { /* start with an empty queue */ }
  }, [authLoading, close, setQueue, userId]);
  const save = useCallback(() => {
    if (!userId || restoredFor.current !== userId) return;
    const at = loadedKey.current === queueRef.current.current?.key ? audio.current?.currentTime ?? 0 : resumeAt.current;
    try { localStorage.setItem(storageKey(userId), JSON.stringify({ queue: queueRef.current, at, autoplay, recent: recent.current } satisfies Saved)); } catch { /* storage full or blocked */ }
  }, [autoplay, userId]);
  useEffect(() => { save(); }, [queue, save]);
  useEffect(() => { const t = setInterval(() => { if (audio.current && !audio.current.paused) save(); }, 5000); window.addEventListener("pagehide", save); return () => { clearInterval(t); window.removeEventListener("pagehide", save); }; }, [save]);

  // Removed songs, and anything not kids-safe on a Kids profile, leave the queue at once.
  useEffect(() => {
    if (!catalog || !queueRef.current.current) return;
    const before = queueRef.current, after = Q.keepAvailable(before, new Map(catalog.songs.map((s) => [s.id, s])));
    if (after.current) { setQueue(after); return; }
    if (after.next.length) { audio.current?.pause(); loadedKey.current = null; setQueue({ ...after, current: after.next[0]!, next: after.next.slice(1) }); setStatus("paused"); } else close();
  }, [catalog, close, setQueue]);

  // When the queue runs dry, line up a similar song early so it can start without the screen on.
  useEffect(() => {
    if (!catalog || !queue.current || queue.next.length || !autoplay || queue.repeat !== "off" || access.isLoading) return;
    const pick = Q.pickAutoplay(queue.current.song, catalog.songs, [...recent.current, ...queue.history.map((h) => h.song.id)], fullAccess, unplayable);
    if (pick) setQueue(Q.enqueueAutoplay(queueRef.current, pick));
  }, [access.isLoading, autoplay, catalog, fullAccess, queue, setQueue, unplayable]);
  const upcoming = queue.next[0]?.song;
  useEffect(() => { if (status === "playing" && upcoming) void linkFor(upcoming).catch(() => undefined); }, [linkFor, status, upcoming]);

  // After sign-in, return to the song that was tapped.
  useEffect(() => {
    if (!userId || !catalog || !inMusic) return;
    let raw: string | null = null;
    try { raw = sessionStorage.getItem(INTENT); sessionStorage.removeItem(INTENT); } catch { /* nothing saved */ }
    if (!raw) return;
    const intent = JSON.parse(raw) as { songId: string; ids: string[]; source: Q.PlaySource };
    const songs = intent.ids.flatMap((id) => catalog.songs.find((s) => s.id === id) ?? []);
    const index = songs.findIndex((s) => s.id === intent.songId);
    if (index >= 0) play(songs, index, intent.source);
  }, [catalog, inMusic, play, userId]);

  useEffect(() => {
    if (!sleep || sleep === "song") return;
    const t = setTimeout(() => { audio.current?.pause(); setSleep(null); toast("Sleep timer finished"); }, Math.max(0, sleep.until - Date.now()));
    return () => clearTimeout(t);
  }, [sleep]);

  const current = queue.current;
  useEffect(() => {
    if (!("mediaSession" in navigator) || !current) return;
    if (status === "playing") claimMediaSession("music");
    if (!ownsMediaSession("music")) return;
    const { song } = current;
    navigator.mediaSession.metadata = new MediaMetadata({ title: song.title, artist: songArtists(song), album: song.album ?? "LETT Music", artwork: song.cover ? [{ src: song.cover, sizes: "512x512" }] : [] });
    navigator.mediaSession.playbackState = status === "playing" || status === "loading" ? "playing" : "paused";
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [["play", () => { if (audio.current?.paused) toggle(); }], ["pause", () => { opening.current = false; audio.current?.pause(); }], ["nexttrack", next], ["previoustrack", previous], ["seekto", (d) => { if (d.seekTime != null) seek(d.seekTime); }], ["stop", () => audio.current?.pause()]];
    for (const [action, handler] of handlers) { try { navigator.mediaSession.setActionHandler(action, handler); } catch { /* not supported here */ } }
  }, [current, next, previous, seek, status, toggle]);

  const toggleMute = useCallback(() => setMuted((m) => !m), []);
  const setVolume = useCallback((v: number) => { setVolumeState(v); setMuted(v === 0); }, []);
  const visible = !!current && !radio.station;
  const value = useMemo<Player>(() => ({
    queue, status, preview, problem, fullAccess, visible, panel, setPanel, autoplay, setAutoplay: (on) => { setAutoplay(on); if (!on) edit((q) => ({ ...q, next: q.next.filter((n) => n.source !== "autoplay") })); }, sleep, setSleep, volume, muted, setVolume, toggleMute,
    play, toggle, next, previous, seek, playNext: (s) => queueSong(s, Q.playNext, "Playing next"), addToQueue: (s) => queueSong(s, Q.addToQueue, "Added to queue"), edit,
    jump: (key) => { setQueue(Q.jumpTo(queueRef.current, key)); start(); }, cycleRepeat: () => edit((q) => ({ ...q, repeat: q.repeat === "off" ? "all" : q.repeat === "all" ? "one" : "off", next: q.repeat === "off" ? q.next.filter((n) => n.source !== "autoplay") : q.next })), close, audio,
  }), [queue, status, preview, problem, fullAccess, visible, panel, autoplay, sleep, volume, muted, setVolume, toggleMute, play, toggle, next, previous, seek, queueSong, edit, setQueue, start, close]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <audio ref={audio} data-music-audio muted={muted} preload="auto" className="hidden"
        onPlaying={(e) => { if (e.currentTarget.src === SILENCE) return; pauseOtherMedia(e.currentTarget); failures.current = 0; opening.current = false; setStatus("playing"); setProblem(null); }}
        onWaiting={() => setStatus((s) => (s === "playing" ? "loading" : s))}
        onPause={(e) => { if (e.currentTarget.src !== SILENCE) setStatus((s) => (s === "playing" || (s === "loading" && loadedKey.current === queueRef.current.current?.key) ? "paused" : s)); save(); }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget, l = listen.current, step = el.currentTime - l.last;
          l.last = el.currentTime;
          if (!el.paused && step > 0 && step < 1.5) l.seconds += step;
          const trackId = queueRef.current.current?.song.id;
          if (l.session && l.seconds >= 30.5 && trackId) { const sessionId = l.session; l.session = null; void recordPlay({ data: { trackId, source: "other", sessionId } }).catch(() => undefined); }
        }}
        onEnded={(e) => {
          if (e.currentTarget.src === SILENCE) return;
          if (preview && !offered.current) { offered.current = true; toast("That was a 30-second preview", { description: "A Lettflix plan plays every song in full.", action: { label: "See plans", onClick: () => void navigate({ to: "/pricing" }) }, duration: 10_000 }); }
          if (sleep === "song") { setSleep(null); stopAtEnd(); return; }
          move(true);
        }}
        onError={(e) => {
          const el = e.currentTarget;
          if (!el.getAttribute("src") || el.src === SILENCE || loadedKey.current !== queueRef.current.current?.key) return;
          const at = el.currentTime || startedAt.current;
          // Paused by the listener: get a fresh link when they press play, without starting sound now.
          if (el.paused && !opening.current) { links.current.delete(queueRef.current.current.song.id); loadedKey.current = null; resumeAt.current = at; return; }
          loadFailed.current(at);
        }} />
    </Ctx.Provider>
  );
}
