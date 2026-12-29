export const NOTIFICATION_PLACES = ["both", "lettflix", "music"] as const;
export type NotificationPlace = (typeof NOTIFICATION_PLACES)[number];
/** The kinds of message that belong on the page someone is looking at. */
export const placesFor = (inMusic: boolean): NotificationPlace[] => ["both", inMusic ? "music" : "lettflix"];
/** While LETT Music is hidden, a music-only message would reach people who can't open it, so only admins get it. */
export const adminsOnly = (place: NotificationPlace, musicLive: boolean) => place === "music" && !musicLive;

const SITE_ORIGIN = "https://lettflix.com";

/** Canonical website links stay inside the current app/router, including www links. */
export function notificationTarget(value: string) {
  const input = value.trim();
  if (!input || input.startsWith("//") || input.includes("\\")) return null;
  try {
    const url = new URL(input, SITE_ORIGIN);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    const internal = ["lettflix.com", "www.lettflix.com", "lettflix.lovable.app"].includes(url.hostname);
    if (!internal) return { internal: false as const, href: url.href };
    return {
      internal: true as const,
      path: url.pathname + url.search,
      hash: url.hash.slice(1),
      href: url.pathname + url.search + url.hash,
    };
  } catch {
    return null;
  }
}

/** Native notification handlers receive a local destination, not an external browser URL. */
export function notificationPath(value: string) {
  return notificationTarget(value)?.href ?? "/";
}

export function notificationActionLabel(value: string): string {
  const target = notificationTarget(value);
  if (target && !target.internal && new URL(target.href).hostname === "web.lwappstore.com") return "Update app";
  return "Watch Now";
}