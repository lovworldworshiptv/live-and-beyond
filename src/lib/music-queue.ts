import type { MusicSong } from "./music-catalog";

export type PlaySource = "artist" | "album" | "playlist" | "search" | "library" | "autoplay" | "other";
export type QueueItem = { key: string; song: MusicSong; source: PlaySource; order: number };
export type Repeat = "off" | "all" | "one";
export type QueueState = { history: QueueItem[]; current: QueueItem | null; next: QueueItem[]; shuffle: boolean; repeat: Repeat };
export const EMPTY_QUEUE: QueueState = { history: [], current: null, next: [], shuffle: false, repeat: "off" };

let counter = 0;
const item = (song: MusicSong, source: PlaySource, order: number): QueueItem => ({ key: `${song.id}:${Date.now().toString(36)}:${++counter}`, song, source, order });
export function shuffled<T>(items: T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; }
  return out;
}

export function startQueue(state: QueueState, songs: MusicSong[], index: number, source: PlaySource, shuffle = state.shuffle, random?: () => number): QueueState {
  const items = songs.map((s, i) => item(s, source, i));
  const current = items[index] ?? null;
  // Shuffled play must still reach the songs before the chosen one.
  const next = shuffle ? shuffled(items.filter((_, i) => i !== index), random) : items.slice(index + 1);
  return { ...state, shuffle, current, next, history: shuffle ? [] : items.slice(0, Math.max(index, 0)) };
}
export const playNext = (s: QueueState, song: MusicSong): QueueState => (s.current ? { ...s, next: [item(song, "other", s.current.order), ...s.next] } : { ...s, current: item(song, "other", 0) });
export const addToQueue = (s: QueueState, song: MusicSong): QueueState => (s.current ? { ...s, next: [...s.next, item(song, "other", Math.max(s.current.order, ...s.next.map((n) => n.order)) + 1)] } : { ...s, current: item(song, "other", 0) });
export const removeFromQueue = (s: QueueState, key: string): QueueState => ({ ...s, next: s.next.filter((n) => n.key !== key) });
export const clearQueue = (s: QueueState): QueueState => ({ ...s, next: [] });
export function moveInQueue(s: QueueState, from: number, to: number): QueueState {
  if (to < 0 || to >= s.next.length || from === to) return s;
  const next = [...s.next]; const [moved] = next.splice(from, 1);
  if (moved) next.splice(to, 0, moved);
  return { ...s, next };
}
export function toggleShuffle(s: QueueState, random?: () => number): QueueState {
  return { ...s, shuffle: !s.shuffle, next: s.shuffle ? [...s.next].sort((a, b) => a.order - b.order) : shuffled(s.next, random) };
}
export function jumpTo(s: QueueState, key: string): QueueState {
  const at = s.next.findIndex((n) => n.key === key);
  if (at < 0) return s;
  return { ...s, history: [...s.history, ...(s.current ? [s.current] : []), ...s.next.slice(0, at)].slice(-100), current: s.next[at]!, next: s.next.slice(at + 1) };
}
/** Moves on. `ended` is a song finishing by itself, the only time Repeat one replays it. */
export function advance(s: QueueState, ended: boolean, random?: () => number): QueueState {
  if (!s.current || (ended && s.repeat === "one")) return s;
  const [first, ...rest] = s.next;
  if (first) return { ...s, history: [...s.history, s.current].slice(-100), current: first, next: rest };
  if (s.repeat === "all") {
    const everything = [...s.history, s.current];
    const again = s.shuffle ? shuffled(everything, random) : everything;
    return { ...s, history: [], current: again[0]!, next: again.slice(1) };
  }
  return { ...s, history: [...s.history, s.current].slice(-100), current: null };
}
export function goBack(s: QueueState): QueueState {
  const last = s.history.at(-1);
  return last ? { ...s, history: s.history.slice(0, -1), current: last, next: s.current ? [s.current, ...s.next] : s.next } : s;
}
/** Drops songs that stopped being available, such as removed artists or a switch to a Kids profile. */
export function keepAvailable(s: QueueState, songs: Map<string, MusicSong>): QueueState {
  const fresh = (items: QueueItem[]) => items.flatMap((i) => { const song = songs.get(i.song.id); return song ? [{ ...i, song }] : []; });
  return { ...s, history: fresh(s.history), current: s.current ? fresh([s.current])[0] ?? null : null, next: fresh(s.next) };
}

export const MAX_FAILURES = 3;
/** A file that won't load: offline waits for the listener, online gets one fresh link, then the song is skipped. */
export const afterLoadError = (online: boolean, retried: boolean): "wait" | "retry" | "skip" => (!online ? "wait" : retried ? "skip" : "retry");
/** Leaves out a song that can't be played here and moves on. A third failure in a row, or nothing left, stops the music. */
export function skipFailed(s: QueueState, failures: number): { queue: QueueState; failures: number; stop: boolean } {
  const failed = s.current?.song.id;
  const playable = (items: QueueItem[]) => items.filter((i) => i.song.id !== failed);
  const next = playable(s.next), history = playable(s.history);
  const again = !next.length && s.repeat === "all" ? history : null;
  const [first, ...rest] = again ?? next;
  if (failures + 1 >= MAX_FAILURES || !first) return { queue: s, failures: failures + 1, stop: true };
  return { queue: { ...s, current: first, next: rest, history: again ? [] : history }, failures: failures + 1, stop: false };
}

/** Same artist first, then the closest genre and language. Recent songs only when nothing else is left. */
export function pickAutoplay(last: MusicSong, songs: MusicSong[], recent: string[], fullAccess: boolean, unplayable: (s: MusicSong) => boolean = () => false): MusicSong | null {
  const open = songs.filter((s) => s.id !== last.id && (fullAccess || s.free) && !unplayable(s));
  const fresh = open.filter((s) => !recent.includes(s.id));
  const score = (s: MusicSong) => (s.artistId === last.artistId ? 100 : 0) + (s.people.some((p) => p.id === last.artistId) ? 40 : 0) + (s.genre && s.genre === last.genre ? 20 : 0) + (s.language && s.language === last.language ? 10 : 0);
  if (fresh.length) return [...fresh].sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id))[0]!;
  // Oldest listen first, so a small catalogue rotates.
  return [...open].sort((a, b) => recent.lastIndexOf(a.id) - recent.lastIndexOf(b.id))[0] ?? ((fullAccess || last.free) && !unplayable(last) ? last : null);
}
export function enqueueAutoplay(s: QueueState, song: MusicSong): QueueState { return { ...s, next: [...s.next, item(song, "autoplay", 1e6)] }; }
