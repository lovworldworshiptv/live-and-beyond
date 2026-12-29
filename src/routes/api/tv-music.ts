import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const trackId = z.string().uuid();
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("open"), trackId }),
  z.object({ action: z.literal("play"), trackId, source: z.enum(["artist", "album", "playlist", "search", "library", "autoplay", "other"]), sessionId: z.string().uuid().optional() }),
]);
const answer = (value: unknown, status = 200) => Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
const country = (request: Request) => request.headers.get("cf-ipcountry") ?? "";

/** LETT Music for the TV app in public/tv. Songs open and count through the same rules as the website. */
export const Route = createFileRoute("/api/tv-music")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { tvListener, tvMusic } = await import("@/lib/tv-music.server");
        const listener = await tvListener(request);
        if (!listener) return answer({ error: "Sign in first" }, 401);
        try {
          return answer(await tvMusic(listener, country(request), new URL(request.url).searchParams.get("kids") === "1"));
        } catch (error) {
          console.error("tv music", error);
          return answer({ error: "LETT Music is unavailable. Try again." }, 503);
        }
      },
      POST: async ({ request }) => {
        const { tvListener } = await import("@/lib/tv-music.server");
        const listener = await tvListener(request);
        if (!listener) return answer({ error: "Sign in first" }, 401);
        const input = body.safeParse(await request.json().catch(() => null));
        if (!input.success) return answer({ error: "Invalid request" }, 400);
        const { openMusicPlayback, countMusicPlay } = await import("@/lib/music.server");
        try {
          return answer(input.data.action === "open" ? await openMusicPlayback(input.data.trackId, listener.userId, country(request), false) : await countMusicPlay(input.data, listener.userId, country(request)));
        } catch (error) {
          console.error("tv music", error);
          return answer({ error: "This song could not be opened. Try again." }, 503);
        }
      },
    },
  },
});
