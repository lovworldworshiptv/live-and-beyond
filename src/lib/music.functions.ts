import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const kind = z.enum(["audio", "preview"]);
const trackId = z.string().uuid();

export const getMusicPlayback = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ trackId, clip: z.boolean().default(false) }).parse(d))
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { openMusicPlayback } = await import("./music.server");
    return openMusicPlayback(data.trackId, context.userId, getRequest().headers.get("cf-ipcountry") ?? "", data.clip);
  });

export const beginMusicUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ trackId, kind, type: z.enum(["audio/mpeg", "audio/mp4", "audio/aac", "audio/wav"]) })
    .refine((v) => (v.kind === "preview") === (v.type === "audio/wav"), "Use an MP3 or M4A song").parse(d))
  .handler(async ({ data, context }) => {
    const { startMusicUpload } = await import("./music.server");
    return startMusicUpload(data.trackId, context.userId, data.kind, data.type);
  });

export const completeMusicUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ trackId, kind, path: z.string().max(200).regex(/^[0-9a-f-]{36}\/(audio|preview)-[0-9a-f-]{36}\.(mp3|m4a|aac|wav)$/), durationSeconds: z.number().int().min(0).max(6 * 3600) }).parse(d))
  .handler(async ({ data, context }) => {
    const { finishMusicUpload } = await import("./music.server");
    return finishMusicUpload(data, context.userId);
  });

export const getSongDownload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ trackId }).parse(d))
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { songDownload } = await import("./music.server");
    return songDownload(data.trackId, context.userId, country());
  });

const country = () => getRequest().headers.get("cf-ipcountry") ?? "";

export const getMusicAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { musicAccessFor } = await import("./music.server");
    return musicAccessFor(context.userId, country());
  });

export const recordMusicPlay = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ trackId, source: z.enum(["artist", "album", "playlist", "search", "library", "autoplay", "other"]), sessionId: z.string().uuid().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { countMusicPlay } = await import("./music.server");
    return countMusicPlay(data, context.userId, country());
  });

const imageType = z.enum(["image/jpeg", "image/png", "image/webp"]);
export const beginArtistImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ artistId: z.string().uuid(), type: imageType }).parse(d))
  .handler(async ({ data, context }) => {
    const { startArtistImage } = await import("./music.server");
    return startArtistImage(data.artistId, context.userId, data.type);
  });
export const completeArtistImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ artistId: z.string().uuid(), path: z.string().max(200) }).parse(d))
  .handler(async ({ data, context }) => {
    const { finishArtistImage } = await import("./music.server");
    return finishArtistImage(data.artistId, context.userId, data.path);
  });

export const beginIdentityUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ type: z.enum(["image/jpeg", "image/png", "image/webp", "application/pdf"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const { startIdentityUpload } = await import("./music.server");
    return startIdentityUpload(context.userId, data.type);
  });
const link = z.string().trim().url().max(300).refine((v) => /^https?:\/\//i.test(v), "Use a full web address");
export const applyAsArtist = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ artistName: z.string().trim().min(1).max(120), message: z.string().trim().max(1000), socialLinks: z.record(z.string().max(20), link).refine((v) => Object.keys(v).length <= 8), identityPath: z.string().max(200) }).parse(d))
  .handler(async ({ data, context }) => {
    const { submitArtistApplication } = await import("./music.server");
    return submitArtistApplication(context.userId, data);
  });
export const viewIdentityDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ applicationId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error } = await context.supabase.rpc("is_staff", { _user_id: context.userId, _area: "music", _editors: false });
    if (error || !isAdmin) throw new Error("Admins only.");
    const { openIdentityDocument } = await import("./music.server");
    return openIdentityDocument(data.applicationId);
  });

export type MusicShare = { title: string; description: string; image: string | null } | null;
/** Titles and share pictures for links. Reads as a visitor, so hidden or unreleased music returns nothing. */
export const getMusicShare = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ kind: z.enum(["artist", "album", "playlist"]), key: z.string().max(200) }).parse(d))
  .handler(async ({ data }): Promise<MusicShare> => {
    const { visitorMusicShare } = await import("./music-share.server");
    return visitorMusicShare(data.kind, data.key);
  });
