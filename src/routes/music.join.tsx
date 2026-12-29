import { pageHead } from "@/lib/music-head";
import { createFileRoute } from "@tanstack/react-router";
import { ArtistApplication } from "@/components/music/artist-application";

export const Route = createFileRoute("/music/join")({
  head: () => pageHead("Become a LETT Music artist", "Apply to publish your gospel music on LETT Music."),
  component: ArtistApplication,
});
