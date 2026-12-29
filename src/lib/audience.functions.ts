import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

const UUID = z.string().uuid();
const schema = z.object({
  kind: z.enum(["visit", "click", "stream", "share_open"]),
  targetType: z.enum(["channel", "creator", "title"]),
  channelId: z.string().max(120).nullish(),
  creatorId: UUID.nullish(),
  titleId: UUID.nullish(),
  service: z.enum(["tv", "radio", "vod", "podcast"]).nullish(),
  sessionId: z.string().max(80).nullish(),
  platform: z.string().max(20).nullish(),
});

function decodeHeader(v: string | null) {
  if (!v) return null;
  try { return decodeURIComponent(v).slice(0, 80); } catch { return v.slice(0, 80); }
}

/** Public: records an audience signal with the visitor's approximate city/country from the edge network. */
export const recordAudienceEvent = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => schema.parse(input))
  .handler(async ({ data }) => {
    try {
      const request = getRequest();
      const cf = (request as unknown as { cf?: { country?: string; city?: string } }).cf;
      const country = cf?.country ?? request.headers.get("cf-ipcountry");
      const city = cf?.city ?? decodeHeader(request.headers.get("cf-ipcity"));
      const [{ supabaseAdmin }, { networkKey }] = await Promise.all([import("@/integrations/supabase/client.server"), import("./audience.server")]);
      // The database rejects unknown or unpublished targets and limits how often one network counts.
      const { data: counted, error } = await supabaseAdmin.rpc("record_audience_event", {
        _visitor: await networkKey(request.headers.get("cf-connecting-ip")),
        _kind: data.kind,
        _target_type: data.targetType,
        ...(data.channelId ? { _channel: data.channelId } : {}),
        ...(data.titleId ? { _title: data.titleId } : {}),
        ...(data.creatorId ? { _creator: data.creatorId } : {}),
        ...(data.service ? { _service: data.service } : {}),
        ...(data.sessionId ? { _session: data.sessionId } : {}),
        ...(data.platform ? { _platform: data.platform } : {}),
        ...(country && country !== "XX" ? { _country: country.slice(0, 2) } : {}),
        ...(city ? { _city: city } : {}),
      });
      if (error) console.error("audience event", error);
      return { ok: counted === true };
    } catch {
      return { ok: false };
    }
  });
