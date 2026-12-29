import { createFileRoute } from "@tanstack/react-router";
import { ArtistApplication } from "@/components/music/artist-application";

export const Route = createFileRoute("/music/join")({
  head: () => ({ meta: [{ title: "Become a LETT Music artist" }, { name: "description", content: "Apply to publish your gospel music on LETT Music." }, { property: "og:title", content: "Become a LETT Music artist" }] }),
  component: ArtistApplication,
});
