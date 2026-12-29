import type { BottomNavItem } from "./homepage-defaults";

/** Games always shows a console. Series replaces the generic sparkle it was first saved with, but keeps any other icon an admin picks. */
function tabIcon(to: string, icon: string): string {
  const path = to.split(/[?#]/)[0]?.replace(/\/$/, "");
  if (path === "/games") return "gamepad";
  return path === "/series" && icon === "sparkles" ? "series" : icon;
}

export function usableBottomNavItems(items: BottomNavItem[] | undefined): BottomNavItem[] {
  return (items ?? []).flatMap((item) => {
    const label = item?.label?.trim();
    const to = item?.to?.trim();
    return label && to?.startsWith("/") && !to.startsWith("//")
      ? [{ label, to, icon: tabIcon(to, item.icon) }]
      : [];
  }).slice(0, 5);
}

export const isMusicPath = (pathname: string) => pathname === "/music" || pathname.startsWith("/music/");

/** Signing in is a detour, not a move to Lettflix. */
export const leftMusic = (from: string, to: string) => isMusicPath(from) && !isMusicPath(to) && !/^\/auth(\/|$)/.test(to);

const ARTIST_SIGN_UP = /^\/music\/(join|artist-admin)\/?$/;
/** Artists can apply and work before launch, but music menu items would lead them to closed pages. While the switch is still loading, only those pages keep the Lettflix menu. */
export const showsMusicMenu = (pathname: string, open: boolean, loaded: boolean) => isMusicPath(pathname) && (open || (!loaded && !ARTIST_SIGN_UP.test(pathname)));

/** Inside LETT Music both menus show these instead of the saved Lettflix menus. */
export const MUSIC_NAV: BottomNavItem[] = [
  { label: "Home", to: "/music", icon: "home" },
  { label: "New", to: "/music/new", icon: "audio" },
  { label: "Discover", to: "/music/search", icon: "compass" },
  { label: "Library", to: "/music/library", icon: "library" },
  { label: "Lettflix", to: "/", icon: "tv" },
];

/** Choose the most specific matching tab when CMS paths overlap. */
export function activeBottomNavIndex(items: BottomNavItem[], pathname: string): number {
  let best = -1;
  let bestLength = -1;
  items.forEach((item, index) => {
    const matches = item.to === "/" ? pathname === "/" : pathname === item.to || pathname.startsWith(`${item.to}/`);
    if (matches && item.to.length > bestLength) {
      best = index;
      bestLength = item.to.length;
    }
  });
  return best;
}
