import { createFileRoute } from "@tanstack/react-router";
import { canWatchChannel } from "@/lib/channel-watch";
import { mediaPreflight, withMediaCors } from "@/lib/tv-support";

/**
 * Manifest proxy for live channels.
 *
 * The browser only ever sees `/api/public/stream/<slug>.m3u8`. We resolve the
 * real Cloudflare Stream master playlist server-side, then rewrite every URI in
 * it to an absolute Cloudflare CDN URL so renditions and segments continue to be
 * delivered straight from the edge (no media passes through this worker).
 *
 * Free channels are open to everyone. Premium channels need a signed-in viewer with a plan or trial; their
 * real address lives in `channel_private_streams`, which no browser can read.
 */
async function findChannel(slug: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("cms_channels")
    .select("id, stream_url, tv_source, access")
    .eq("slug", slug)
    .maybeSingle();
  return data;
}

async function hasPaidAccess(request: Request, access: string): Promise<boolean> {
  if (canWatchChannel(null, access, "none")) return true;
  const [{ tvListener }, { musicPlan }] = await Promise.all([import("@/lib/tv-music.server"), import("@/lib/music.server")]);
  const viewer = await tvListener(request);
  return !!viewer && canWatchChannel(viewer.userId, access, await musicPlan(viewer.userId));
}

async function resolveUpstream(row: NonNullable<Awaited<ReturnType<typeof findChannel>>>): Promise<string | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  if ((row.tv_source ?? "external") === "ingest") {
    const { data: session } = await supabaseAdmin
      .from("live_sessions")
      .select("playback_hls_url")
      .eq("channel_id", row.id)
      .eq("status", "live")
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const live = (session as { playback_hls_url?: string | null } | null)?.playback_hls_url;
    if (live) return live;
  }
  if (row.access !== "free") {
    const { data: hidden } = await supabaseAdmin.from("channel_private_streams").select("stream_url").eq("channel_id", row.id).maybeSingle();
    return hidden?.stream_url ?? null;
  }
  return row.stream_url ?? null;
}

function rewriteManifest(body: string, upstream: string) {
  const base = new URL(upstream);
  const abs = (uri: string) => {
    try {
      return new URL(uri, base).toString();
    } catch {
      return uri;
    }
  };
  return body
    .split("\n")
    .map((raw) => {
      const line = raw.trimEnd();
      if (!line) return line;
      if (line.startsWith("#")) {
        // Rewrite URI="..." attributes (media renditions, keys, maps).
        return line.replace(/URI="([^"]+)"/g, (_m, uri: string) => `URI="${abs(uri)}"`);
      }
      return abs(line);
    })
    .join("\n");
}

async function manifest(rawSlug: string, request: Request): Promise<Response> {
  const slug = rawSlug.replace(/\.m3u8$/i, "");
  if (!slug) return new Response("Not found", { status: 404 });

  const channel = await findChannel(slug);
  if (!channel) return new Response("Not found", { status: 404 });
  if (!(await hasPaidAccess(request, channel.access))) {
    return new Response("This channel needs a Lettflix plan", { status: 403, headers: { "cache-control": "no-store" } });
  }

  const upstream = await resolveUpstream(channel);
  if (!upstream || !/\.m3u8(\?|$)/i.test(upstream)) {
    return new Response("Not found", { status: 404 });
  }

  const res = await fetch(upstream, { headers: { accept: "application/vnd.apple.mpegurl,*/*" } });
  if (!res.ok) return new Response("Stream unavailable", { status: 502 });
  const text = await res.text();

  return new Response(rewriteManifest(text, upstream), {
    status: 200,
    headers: {
      "content-type": "application/vnd.apple.mpegurl",
      "cache-control": "no-store",
    },
  });
}

export const Route = createFileRoute("/api/public/stream/$slug")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) => mediaPreflight(request),
      GET: async ({ params, request }) => withMediaCors(request, await manifest(String((params as { slug?: string }).slug ?? ""), request)),
    },
  },
});
