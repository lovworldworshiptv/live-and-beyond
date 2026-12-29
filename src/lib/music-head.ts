import type { MusicShare } from "./music.functions";

/** Page title and share tags. Hidden or missing music stays out of search engines. */
export function shareHead(share: MusicShare, what: string) {
  if (!share) return { meta: [{ title: `${what} — LETT Music` }, { name: "description", content: "Listen on LETT Music, included with Lettflix." }, { name: "robots", content: "noindex" }] };
  const title = `${share.title} — LETT Music`;
  return { meta: [
    { title }, { name: "description", content: share.description }, { property: "og:title", content: title }, { property: "og:description", content: share.description }, { name: "twitter:card", content: "summary_large_image" },
    ...(share.image?.startsWith("https://") ? [{ property: "og:image", content: share.image }, { name: "twitter:image", content: share.image }] : []),
  ] };
}
