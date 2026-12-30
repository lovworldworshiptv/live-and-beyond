import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { AUDIO_TYPES, blockedIn, canPlayMusic, looksLikeSong, MAX_SONG_BYTES, musicLinkSeconds, PREVIEW_SECONDS, wavSeconds, type AudioType, type MusicPlayback } from "./music-access";
import type { ViewerPlan } from "./channel-watch";

const BUCKET = "music-audio";
const bucket = () => supabaseAdmin.storage.from(BUCKET);

async function trackFacts(trackId: string, userId: string) {
  const { data, error } = await supabaseAdmin.rpc("music_playback_facts", { _track_id: trackId, _user_id: userId });
  if (error) { console.error("music access lookup", error); throw new Error("LETT Music is unavailable. Try again."); }
  return data?.[0] ?? null;
}

/** What this person has now. A trial opens every song but never earns an artist money. */
export async function musicPlan(userId: string): Promise<ViewerPlan> { const { viewerPlan } = await import("./billing.server"); return viewerPlan(userId); }

/** A signed address that saves the song, only for songs a LETT Music admin offers as a free download. */
export async function songDownload(trackId: string, userId: string, country: string) {
  const [facts, { data: song }] = await Promise.all([trackFacts(trackId, userId), supabaseAdmin.from("music_tracks").select("title, free_download").eq("id", trackId).maybeSingle()]);
  const open = facts && (facts.is_public || facts.is_admin) && (facts.is_admin || !blockedIn(facts.blocked_countries, country));
  if (!open || !song?.free_download || !facts.audio_path) return { url: null };
  const extension = facts.audio_path.split(".").pop() ?? "mp3";
  const { data } = await bucket().createSignedUrl(facts.audio_path, 300, { download: `${song.title.replace(/[^\p{L}\p{N} ()'-]+/gu, " ").trim() || "song"}.${extension}` });
  return { url: data?.signedUrl ?? null };
}
const hasMusicPlan = async (userId: string) => (await musicPlan(userId)) !== "none";

/** What is open to this person and where they are, for lock labels and autoplay. */
export async function musicAccessFor(userId: string, country: string) {
  const { data, error } = await supabaseAdmin.rpc("is_staff", { _user_id: userId, _area: "music", _editors: true });
  if (error) throw new Error("LETT Music is unavailable. Try again.");
  return { fullAccess: data === true || (await hasMusicPlan(userId)), country, everywhere: data === true };
}

/** Starts, then later confirms, one real listen. The database checks the 30 seconds and the repeat limits. */
export async function countMusicPlay(input: { trackId: string; source: string; sessionId?: string | undefined }, userId: string, country: string) {
  if (input.sessionId) {
    const { data, error } = await supabaseAdmin.rpc("music_finish_play", { _user_id: userId, _session_id: input.sessionId });
    if (error) console.error("music play finish", error);
    return { sessionId: null, counted: data === true };
  }
  const [facts, plan] = await Promise.all([trackFacts(input.trackId, userId), musicPlan(userId)]);
  // Only public songs heard in full count; admin and artist checks of unreleased work do not.
  if (!facts?.is_public || canPlayMusic(userId, facts, { hasPlan: plan !== "none", country }).mode !== "full") return { sessionId: null, counted: false };
  const { data, error } = await supabaseAdmin.rpc("music_begin_play", { _user_id: userId, _track_id: input.trackId, _source: input.source, _country: country, _paid_plan: plan === "paid" });
  if (error) console.error("music play start", error);
  return { sessionId: data ?? null, counted: false };
}

const IMAGE_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
export type ImageType = keyof typeof IMAGE_TYPES;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

async function assertArtistEditor(artistId: string, userId: string) {
  const { data, error } = await supabaseAdmin.from("music_artist_members").select("role").eq("artist_id", artistId).eq("user_id", userId).in("role", ["admin", "editor"]).maybeSingle();
  if (error || !data) throw new Error("You can't add pictures for this artist.");
}
export async function startArtistImage(artistId: string, userId: string, type: ImageType) {
  await assertArtistEditor(artistId, userId);
  const path = `music/artists/${artistId}/${crypto.randomUUID()}.${IMAGE_TYPES[type]}`;
  const { data, error } = await supabaseAdmin.storage.from("media").createSignedUploadUrl(path);
  if (error) throw new Error("The upload could not start. Try again.");
  return { path, url: data.signedUrl };
}
export async function finishArtistImage(artistId: string, userId: string, path: string) {
  await assertArtistEditor(artistId, userId);
  if (!path.startsWith(`music/artists/${artistId}/`) || path.includes("..")) throw new Error("That picture does not belong to this artist.");
  const media = supabaseAdmin.storage.from("media");
  const { data: info } = await media.info(path);
  if (!info?.size || info.size > MAX_IMAGE_BYTES || !(info.contentType ?? "").startsWith("image/")) { await media.remove([path]); throw new Error("Use a JPG, PNG or WebP picture up to 10 MB."); }
  const { data, error } = await media.createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
  if (error) throw new Error("The picture could not be saved. Try again.");
  return { url: data.signedUrl };
}

export type IdentityType = ImageType | "application/pdf";
export async function startIdentityUpload(userId: string, type: IdentityType) {
  const path = `${userId}/${crypto.randomUUID()}.${type === "application/pdf" ? "pdf" : IMAGE_TYPES[type]}`;
  const { data, error } = await supabaseAdmin.storage.from("music-identity").createSignedUploadUrl(path);
  if (error) throw new Error("The upload could not start. Try again.");
  return { path, url: data.signedUrl };
}
export async function submitArtistApplication(userId: string, input: { artistName: string; message: string; socialLinks: Record<string, string>; identityPath: string }) {
  if (!input.identityPath.startsWith(`${userId}/`) || input.identityPath.includes("..")) return { ok: false as const, message: "Add your proof of identity again." };
  const identity = supabaseAdmin.storage.from("music-identity");
  const { data: file } = await identity.info(input.identityPath);
  if (!file?.size) return { ok: false as const, message: "Your document did not finish uploading. Add it again." };
  const { data: member } = await supabaseAdmin.from("music_artist_members").select("artist_id").eq("user_id", userId).maybeSingle();
  if (member) return { ok: false as const, message: "You already manage an artist page." };
  const { error } = await supabaseAdmin.from("music_artist_applications").insert({ user_id: userId, artist_name: input.artistName, message: input.message || null, social_links: input.socialLinks, identity_path: input.identityPath });
  if (error) {
    if (error.code !== "23505") console.error("artist application", error);
    return { ok: false as const, message: error.code === "23505" ? "Your application is already waiting for a decision." : "Your application was not sent. Try again." };
  }
  // Drop earlier abandoned uploads; documents tied to a past decision keep their own 30-day limit.
  const [{ data: stored }, { data: kept }] = await Promise.all([identity.list(userId, { limit: 100 }), supabaseAdmin.from("music_artist_applications").select("identity_path").eq("user_id", userId)]);
  const keep = new Set((kept ?? []).map((k) => k.identity_path));
  const unused = (stored ?? []).map((f) => `${userId}/${f.name}`).filter((path) => !keep.has(path));
  if (kept && unused.length) await identity.remove(unused);
  return { ok: true as const };
}
export async function openIdentityDocument(applicationId: string) {
  const { data } = await supabaseAdmin.from("music_artist_applications").select("identity_path").eq("id", applicationId).maybeSingle();
  if (!data?.identity_path) return { url: null };
  const { data: link } = await supabaseAdmin.storage.from("music-identity").createSignedUrl(data.identity_path, 300);
  return { url: link?.signedUrl ?? null };
}
/** Deletes documents 30 days after a decision, a batch per run. */
export async function deleteOldIdentityDocuments(): Promise<number> {
  const { data, error } = await supabaseAdmin.from("music_artist_applications").select("id, identity_path").in("status", ["approved", "rejected"]).not("identity_path", "is", null)
    .lt("reviewed_at", new Date(Date.now() - 30 * 86_400_000).toISOString()).order("reviewed_at").limit(200);
  if (error) throw new Error(error.message);
  const paths = data.flatMap((a) => (a.identity_path ? [a.identity_path] : []));
  if (!paths.length) return 0;
  const { error: removeError } = await supabaseAdmin.storage.from("music-identity").remove(paths);
  if (removeError) throw new Error(removeError.message);
  const { error: clearError } = await supabaseAdmin.from("music_artist_applications").update({ identity_path: null }).in("id", data.map((a) => a.id));
  if (clearError) throw new Error(clearError.message);
  return paths.length;
}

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
  const { data: account } = await supabaseAdmin.auth.admin.getUserById(userId);
  const email = account.user?.email?.toLowerCase();
  const results = await Promise.all([
    ...(email ? [supabaseAdmin.from("music_team_invites").delete().eq("email", email)] : []),
    supabaseAdmin.from("music_play_sessions").delete().eq("user_id", userId),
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
