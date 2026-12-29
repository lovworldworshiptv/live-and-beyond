import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { AUDIO_TYPES, canPlayMusic, looksLikeSong, MAX_SONG_BYTES, musicLinkSeconds, PREVIEW_SECONDS, wavSeconds, type AudioType, type MusicPlayback } from "./music-access";

const BUCKET = "music-audio";
const bucket = () => supabaseAdmin.storage.from(BUCKET);

async function trackFacts(trackId: string, userId: string) {
  const { data, error } = await supabaseAdmin.rpc("music_playback_facts", { _track_id: trackId, _user_id: userId });
  if (error) { console.error("music access lookup", error); throw new Error("LETT Music is unavailable. Try again."); }
  return data?.[0] ?? null;
}

/** Plans arrive with billing. Until then nobody is treated as subscribed. */
async function hasMusicPlan(_userId: string): Promise<boolean> { return false; }

export type MusicPlaybackResult = { mode: "full" | "preview"; url: string } | Extract<MusicPlayback, { mode: "none" }>;

export async function openMusicPlayback(trackId: string, userId: string, country: string, clip: boolean): Promise<MusicPlaybackResult> {
  const facts = await trackFacts(trackId, userId);
  const decision = canPlayMusic(userId, facts, { hasPlan: await hasMusicPlan(userId), country });
  if (decision.mode === "none" || !facts) return decision.mode === "none" ? decision : { mode: "none", reason: "unavailable" };
  const mode = clip ? "preview" : decision.mode;
  const path = mode === "full" ? facts.audio_path : facts.preview_path;
  if (!path) return { mode: "none", reason: "unavailable" };
  const { data, error } = await bucket().createSignedUrl(path, musicLinkSeconds(facts.duration_seconds));
  if (error) { console.error("music link", error); throw new Error("This song could not be opened. Try again."); }
  return { mode, url: data.signedUrl };
}

async function assertCanUpload(trackId: string, userId: string) {
  const facts = await trackFacts(trackId, userId);
  if (!facts?.can_upload) throw new Error("You can't change this song's files.");
  return facts;
}

export async function startMusicUpload(trackId: string, userId: string, kind: "audio" | "preview", type: AudioType) {
  await assertCanUpload(trackId, userId);
  const path = `${trackId}/${kind}-${crypto.randomUUID()}.${AUDIO_TYPES[type]}`;
  const { data, error } = await bucket().createSignedUploadUrl(path);
  if (error) { console.error("music upload link", error); throw new Error("The upload could not start. Try again."); }
  return { path, url: data.signedUrl };
}

/** Files count only after the server has looked inside them. */
async function inspect(path: string, kind: "audio" | "preview"): Promise<string | null> {
  if (kind === "preview") {
    const { data } = await bucket().download(path);
    const seconds = data && data.size < 8_000_000 ? wavSeconds(await data.arrayBuffer()) : null;
    return seconds && seconds <= PREVIEW_SECONDS + 0.1 ? null : "The preview must be a clip of 30 seconds or less.";
  }
  const { data: info } = await bucket().info(path);
  if (!info?.size || info.size > MAX_SONG_BYTES) return "The song did not upload completely. Try again.";
  const { data: link } = await bucket().createSignedUrl(path, 60);
  const response = link && (await fetch(link.signedUrl, { headers: { Range: "bytes=0-15" } }));
  if (!response?.ok || !response.body) return "The song could not be checked. Try again.";
  const reader = response.body.getReader();
  const { value } = await reader.read();
  await reader.cancel();
  return value && looksLikeSong(value) ? null : "That file is not an MP3 or M4A song.";
}

export async function finishMusicUpload(input: { trackId: string; kind: "audio" | "preview"; path: string; durationSeconds: number }, userId: string) {
  const facts = await assertCanUpload(input.trackId, userId);
  if (!input.path.startsWith(`${input.trackId}/${input.kind}-`)) throw new Error("That file does not belong to this song.");
  const problem = await inspect(input.path, input.kind);
  if (problem) { await bucket().remove([input.path]); return { ok: false as const, message: problem }; }
  const row = input.kind === "audio" ? { audio_path: input.path } : { preview_path: input.path };
  const { error } = await supabaseAdmin.from("music_track_files").upsert({ track_id: input.trackId, ...row, updated_at: new Date().toISOString() });
  if (error) { console.error("music file save", error); throw new Error("The song file could not be saved. Try again."); }
  if (input.kind === "audio") {
    const { error: durationError } = await supabaseAdmin.from("music_tracks").update({ duration_seconds: input.durationSeconds }).eq("id", input.trackId);
    if (durationError) console.error("music duration save", durationError);
  }
  const old = input.kind === "audio" ? facts.audio_path : facts.preview_path;
  if (old && old !== input.path) await bucket().remove([old]);
  await supabaseAdmin.from("audit_log").insert({ actor_id: userId, action: `music_tracks.${input.kind}_uploaded`, resource_type: "music_tracks", resource_id: input.trackId, metadata: {} });
  return { ok: true as const };
}

/** Removes one person's private music. Published songs stay: they belong to the artist, not a login. */
export async function deletePersonalMusic(userId: string): Promise<string | null> {
  const { data: documents } = await supabaseAdmin.storage.from("music-identity").list(userId, { limit: 1000 });
  if (documents?.length) {
    const { error } = await supabaseAdmin.storage.from("music-identity").remove(documents.map((f) => `${userId}/${f.name}`));
    if (error) return `music-identity: ${error.message}`;
  }
  const results = await Promise.all([
    supabaseAdmin.from("music_library").delete().eq("user_id", userId),
    supabaseAdmin.from("music_follows").delete().eq("user_id", userId),
    supabaseAdmin.from("music_artist_members").delete().eq("user_id", userId),
    supabaseAdmin.from("music_artist_applications").delete().eq("user_id", userId),
    supabaseAdmin.from("music_playlists").delete().eq("owner_user_id", userId),
    supabaseAdmin.from("music_plays").update({ user_id: null }).eq("user_id", userId),
  ]);
  const failed = results.find((r) => r.error);
  return failed?.error ? `music: ${failed.error.message}` : null;
}
