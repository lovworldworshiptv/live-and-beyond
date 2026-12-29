import type { MusicShare } from "./music.functions";
import card from "@/assets/lett-music-share.png.asset.json";

const CARD = `https://lettflix.com${card.url}`;

/** Title, description and share picture for the pages that are not about one artist, album or playlist. */
export const pageHead = (title: string, description: string) => ({ meta: [
  { title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" },
  { property: "og:image", content: CARD }, { name: "twitter:card", content: "summary_large_image" }, { name: "twitter:image", content: CARD },
] });

/** Page title and share tags. Hidden or missing music stays out of search engines. */
export function shareHead(share: MusicShare, what: string) {
  if (!share) return { meta: [{ title: `${what} — LETT Music` }, { name: "description", content: "Listen on LETT Music, included with Lettflix." }, { name: "robots", content: "noindex" }] };
  const title = `${share.title} — LETT Music`;
  return { meta: [
    { title }, { name: "description", content: share.description }, { property: "og:title", content: title }, { property: "og:description", content: share.description }, { name: "twitter:card", content: "summary_large_image" },
    { property: "og:image", content: share.image?.startsWith("https://") ? share.image : CARD }, { name: "twitter:image", content: share.image?.startsWith("https://") ? share.image : CARD },
  ] };
}
