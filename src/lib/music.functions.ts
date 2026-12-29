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
