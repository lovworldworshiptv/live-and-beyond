export type MusicTrackFacts = {
  is_public: boolean;
  is_admin: boolean;
  is_own: boolean;
  access: string;
  blocked_countries: string[];
};
export type MusicPlayback = { mode: "full" | "preview" } | { mode: "none"; reason: "sign_in" | "unavailable" | "country" };

/** An unknown location cannot be shown to be outside a blocked country. */
export const blockedIn = (blocked: string[], country: string) => blocked.length > 0 && (!country || blocked.includes(country.toUpperCase()));

/** The single rule for who hears what. Every music playback path must use it. */
export function canPlayMusic(userId: string | null, track: MusicTrackFacts | null, listener: { hasPlan: boolean; country: string }): MusicPlayback {
  if (!userId) return { mode: "none", reason: "sign_in" };
  if (!track) return { mode: "none", reason: "unavailable" };
  if (track.is_admin || track.is_own) return { mode: "full" };
  if (!track.is_public) return { mode: "none", reason: "unavailable" };
  if (blockedIn(track.blocked_countries, listener.country)) return { mode: "none", reason: "country" };
  return { mode: track.access === "free" || listener.hasPlan ? "full" : "preview" };
}

/** Links outlive the song, so one is never swapped while it plays. */
export const musicLinkSeconds = (durationSeconds: number) => Math.min(Math.max(durationSeconds, 0), 6 * 3600) + 3600;

export const PREVIEW_SECONDS = 30;
export const AUDIO_TYPES = { "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/aac": "aac", "audio/wav": "wav" } as const;
export type AudioType = keyof typeof AUDIO_TYPES;
export const MAX_SONG_BYTES = 50 * 1024 * 1024;

export function songFileType(name: string): AudioType | null {
  const ext = name.toLowerCase().split(".").pop();
  return ext === "mp3" ? "audio/mpeg" : ext === "m4a" ? "audio/mp4" : ext === "aac" ? "audio/aac" : null;
}

/** 16-bit mono WAV: every browser can make and play it. */
export function encodeWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const text = (at: number, value: string) => { for (let i = 0; i < value.length; i++) view.setUint8(at + i, value.charCodeAt(i)); };
  text(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, "data"); view.setUint32(40, samples.length * 2, true);
  samples.forEach((sample, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * 32767, true));
  return buffer;
}

/** Length of a clip made by encodeWav, or null. Stops a full song being filed as a preview. */
export function wavSeconds(buffer: ArrayBuffer): number | null {
  if (buffer.byteLength <= 44) return null;
  const view = new DataView(buffer);
  const text = (at: number) => String.fromCharCode(...new Uint8Array(buffer, at, 4));
  if (text(0) !== "RIFF" || text(8) !== "WAVE" || text(36) !== "data" || view.getUint16(20, true) !== 1) return null;
  const rate = view.getUint32(24, true);
  if (rate < 8000 || view.getUint16(22, true) !== 1 || view.getUint16(34, true) !== 16) return null;
  return (buffer.byteLength - 44) / (rate * 2);
}

/** True for the opening bytes of an MP3, AAC or M4A file. */
export function looksLikeSong(head: Uint8Array): boolean {
  const text = (from: number, to: number) => String.fromCharCode(...head.slice(from, to));
  return text(0, 3) === "ID3" || text(4, 8) === "ftyp" || (head[0] === 0xff && ((head[1] ?? 0) & 0xe0) === 0xe0);
}

export function formatDuration(seconds: number): string {
  return seconds > 0 ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}` : "—";
}

/** What still stops a song being published. The database enforces the same list. */
export function missingForPublish(track: { audio_ready: boolean; preview_ready: boolean; cover_url: string | null; rights_confirmed_at: string | null }, albumCover: string | null): string[] {
  return [!track.audio_ready && "song file", !track.preview_ready && "preview", !(track.cover_url || albumCover) && "cover", !track.rights_confirmed_at && "rights confirmation"].filter((x): x is string => !!x);
}

export const MAX_PICTURE_BYTES = 10 * 1024 * 1024;
/** Why a picture can't be used for an artist, song or album, or null. Other formats (such as iPhone HEIC) don't show in every browser or on TV. */
export function pictureProblem(file: { type: string; size: number }): string | null {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return "Use a JPG, PNG or WebP picture.";
  return file.size > MAX_PICTURE_BYTES ? "Pictures can be up to 10 MB." : null;
}
