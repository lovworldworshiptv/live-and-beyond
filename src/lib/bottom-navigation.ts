import type { BottomNavItem } from "./homepage-defaults";

export function usableBottomNavItems(items: BottomNavItem[] | undefined): BottomNavItem[] {
  return (items ?? []).flatMap((item) => {
    const label = item?.label?.trim();
    const to = item?.to?.trim();
    return label && to?.startsWith("/") && !to.startsWith("//")
      ? [{ label, to, icon: to.split(/[?#]/)[0]?.replace(/\/$/, "") === "/games" ? "gamepad" : item.icon }]
      : [];
  }).slice(0, 5);
}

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
