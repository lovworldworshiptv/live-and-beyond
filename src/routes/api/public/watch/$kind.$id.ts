import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { mediaPreflight, withMediaCors } from "@/lib/tv-support";

/** Gives the real address of a Premium title, station or automated-channel video only to someone with a plan or trial, or to the people who run it. */
export const Route = createFileRoute("/api/public/watch/$kind/$id")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) => mediaPreflight(request),
      GET: async ({ params, request }) => {
        const reply = (body: object, status: number) => withMediaCors(request, Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } }));
        const item = z.object({ kind: z.enum(["title", "radio", "asset"]), id: z.string().uuid() }).safeParse(params);
        if (!item.success) return reply({ error: "Not found" }, 404);
        const [{ tvListener }, { premiumAddress }] = await Promise.all([import("@/lib/tv-music.server"), import("@/lib/billing.server")]);
        const viewer = await tvListener(request);
        if (!viewer) return reply({ error: "Sign in to play this" }, 401);
        const found = await premiumAddress(item.data.kind, item.data.id, viewer.userId);
        if (!found?.stream_url) return reply({ error: "Not found" }, 404);
        return found.allowed ? reply({ url: found.stream_url }, 200) : reply({ error: "This needs a Lettflix plan" }, 403);
      },
    },
  },
});
