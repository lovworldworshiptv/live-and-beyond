import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ access: "free", viewer: null as { userId: string } | null, plan: "none" }));
const REAL = "https://cdn.example.com/live/master.m3u8", HIDDEN = "https://cdn.example.com/hidden/master.m3u8";

vi.mock("@/integrations/supabase/client.server", () => {
  const rows = (table: string) => table === "cms_channels" ? { id: "c", stream_url: state.access === "free" ? REAL : "https://lettflix.com/api/public/stream/one.m3u8", tv_source: "external", access: state.access } : table === "channel_private_streams" ? { stream_url: HIDDEN } : null;
  const from = (table: string) => { const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: rows(table) }) }; return query; };
  return { supabaseAdmin: { from } };
});
vi.mock("@/lib/tv-music.server", () => ({ tvListener: async () => state.viewer }));
vi.mock("@/lib/music.server", () => ({ musicPlan: async () => state.plan }));

import { Route } from "@/routes/api/public/stream.$slug";
import { Route as WatchRoute } from "@/routes/api/public/watch/$kind.$id";
import { canWatchChannel } from "./channel-watch";
import { needsSignedStream, protectedChannelSrc } from "./stream-src";

const upstream = vi.fn(async (_url: string) => new Response("#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1\nlow.m3u8"));
async function open(): Promise<Response> {
  const handlers = Route.options.server?.handlers as unknown as { GET: (input: { params: { slug: string }; request: Request }) => Promise<Response> };
  return handlers.GET({ params: { slug: "one.m3u8" }, request: new Request("https://lettflix.com/api/public/stream/one.m3u8") });
}

describe("channel stream address", () => {
  beforeEach(() => { Object.assign(state, { access: "free", viewer: null, plan: "none" }); upstream.mockClear(); vi.stubGlobal("fetch", upstream); });

  it("gives a signed-out visitor a free channel's manifest", async () => {
    const response = await open();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/vnd.apple.mpegurl");
    expect(await response.text()).toContain("https://cdn.example.com/live/low.m3u8");
  });
  it("refuses a signed-out visitor on a premium channel without opening or revealing the stream", async () => {
    state.access = "premium";
    const response = await open();
    expect(response.status).toBe(403);
    expect(await response.text()).not.toContain("cdn.example.com");
    expect(upstream).not.toHaveBeenCalled();
  });
  it("refuses a signed-in viewer without a plan", async () => {
    Object.assign(state, { access: "premium", viewer: { userId: "u" }, plan: "none" });
    expect((await open()).status).toBe(403);
  });
  it.each(["trial", "paid", "staff"])("opens a premium channel for a signed-in viewer whose plan is %s", async (plan) => {
    Object.assign(state, { access: "premium", viewer: { userId: "u" }, plan });
    const response = await open();
    expect(response.status).toBe(200);
    expect(upstream.mock.calls[0]?.[0]).toBe(HIDDEN);
  });
  it("sends the viewer's sign-in only for premium channels", () => {
    expect(needsSignedStream(protectedChannelSrc("one", REAL) ?? "")).toBe(false);
    expect(needsSignedStream(protectedChannelSrc("one", "https://lettflix.com/api/public/stream/one.m3u8") ?? "")).toBe(true);
  });
  it("treats an unknown access value as premium", () => { expect(canWatchChannel(null, "vip", "paid")).toBe(false); });
});

describe("which websites can read these addresses", () => {
  beforeEach(() => { Object.assign(state, { access: "free", viewer: null, plan: "none" }); vi.stubGlobal("fetch", upstream); });
  type Handler = (input: { params: Record<string, string>; request: Request }) => Promise<Response>;
  const routes = [["stream", Route, { slug: "one.m3u8" }, 200], ["watch", WatchRoute, { kind: "title", id: "00000000-0000-4000-8000-000000000001" }, 401]] as const;
  const call = (route: (typeof routes)[number][1], method: "GET" | "OPTIONS", params: Record<string, string>, origin?: string) =>
    (route.options.server?.handlers as unknown as Record<string, Handler>)[method]!({ params, request: new Request("https://lettflix.com/api/public/x", { method, headers: origin ? { origin } : {} }) });

  it.each(routes)("%s answers Lettflix and its TV app, never every website", async (_name, route, params, status) => {
    for (const origin of ["https://lettflix.com", "https://www.lettflix.com", "https://lettflix.lovable.app"]) {
      const response = await call(route, "GET", params, origin);
      expect([response.status, response.headers.get("access-control-allow-origin")]).toEqual([status, origin]);
      const preflight = await call(route, "OPTIONS", params, origin);
      expect([preflight.status, preflight.headers.get("access-control-allow-headers")]).toEqual([204, "Authorization"]);
    }
    for (const origin of ["https://evil.example", "https://lettflix.com.evil.example", "null", undefined]) {
      const response = await call(route, "GET", params, origin);
      expect([response.status, response.headers.get("access-control-allow-origin"), response.headers.get("vary")]).toEqual([status, null, "Origin"]);
    }
    expect((await call(route, "OPTIONS", params, "https://evil.example")).status).toBe(403);
  });
});
