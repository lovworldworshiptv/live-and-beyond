/**
 * Playback sources are served to the browser through a same-origin manifest
 * proxy so the underlying Cloudflare Stream URL is never printed into the DOM
 * (right-click → "Copy video address" only yields the Lettflix endpoint).
 */
export function protectedChannelSrc(slug: string | null | undefined, url: string | null | undefined) {
  if (!url) return url ?? null;
  if (!slug) return url;
  if (!/\.m3u8(\?|$)/i.test(url)) return url;
  // The database replaces a premium channel's address with ours, so the player knows to send the viewer's sign-in.
  return `/api/public/stream/${encodeURIComponent(slug)}.m3u8${/^https:\/\/[^/]+\/api\/public\/stream\//.test(url) ? "?signed=1" : ""}`;
}

/** A browser's own HLS player can't send a sign-in, so these always use hls.js where it runs. */
export const needsSignedStream = (src: string) => src.startsWith("/api/public/stream/") && src.endsWith("?signed=1");
