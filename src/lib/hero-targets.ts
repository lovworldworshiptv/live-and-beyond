/**
 * Hero banners link to either an on-demand title or a live channel.
 * Channel links must land on the live player, so they carry the channel page's
 * `#watch` anchor that starts playback automatically.
 */

const CHANNEL_PATH = /^\/channels\/[^/?#]+/;

/** True when a hero CTA target is a specific channel page. */
export function isChannelHeroTarget(to: string): boolean {
  return CHANNEL_PATH.test(to);
}

/** Anchor that makes a channel page start its live stream; undefined for other targets. */
export function heroCtaHash(to: string): string | undefined {
  return isChannelHeroTarget(to) ? "watch" : undefined;
}

type ScrollTarget = { scrollIntoView: (options?: ScrollIntoViewOptions) => void };

/** Scroll a loaded channel page to the programme section linked by a spotlight. */
export function scrollToProgrammeSchedule(hash: string, target: ScrollTarget | null): boolean {
  if (hash !== "#schedule" || !target) return false;
  target.scrollIntoView({ behavior: "auto", block: "start" });
  return true;
}
