import { createFileRoute } from "@tanstack/react-router";
import { ArtistAdmin } from "@/components/music/artist-admin";

export const ARTIST_TABS = ["overview", "profile", "albums", "songs", "numbers", "promotion", "team", "earnings"] as const;
export type ArtistTab = (typeof ARTIST_TABS)[number];
export const Route = createFileRoute("/music/artist-admin")({
  validateSearch: (s: Record<string, unknown>): { tab?: ArtistTab } => (ARTIST_TABS.includes(s["tab"] as ArtistTab) ? { tab: s["tab"] as ArtistTab } : {}),
  head: () => ({ meta: [{ title: "Artist dashboard — LETT Music" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: ArtistAdmin,
});
