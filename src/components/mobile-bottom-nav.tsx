import { Link, useRouterState } from "@tanstack/react-router";
import { bottomNavIcon } from "@/lib/bottom-nav-icons";
import { useCmsSetting } from "@/lib/cms-catalog";
import { useFeatureFlags, isPathEnabled } from "@/lib/feature-flags";
import { defaultBottomNav, type BottomNavConfig } from "@/lib/homepage-defaults";
import { activeBottomNavIndex, showsMusicMenu, MUSIC_NAV, usableBottomNavItems } from "@/lib/bottom-navigation";
import { useAuth } from "@/hooks/use-auth";
import { useViewerProfiles } from "@/lib/viewer-profiles";
import { isKidsViewerPath } from "@/lib/viewer-content";

// Locked bar height (content area, excluding safe-area inset).
const BAR_HEIGHT = "var(--bottom-nav-height)";
// Indicator width — centered under each tab via calc().
const INDICATOR_WIDTH = 24; // px

export function MobileBottomNav() {
  const { value: config } = useCmsSetting<BottomNavConfig>("bottomNav", defaultBottomNav);
  const { flags, loaded } = useFeatureFlags();
  const { isMusicStaff } = useAuth();
  const { active } = useViewerProfiles();
  const configured = usableBottomNavItems(config?.items?.length ? config.items : defaultBottomNav.items);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const items = showsMusicMenu(pathname, isMusicStaff || isPathEnabled(flags, "/music"), loaded) ? MUSIC_NAV : configured.filter((item) => isPathEnabled(flags, item.to) && (!active?.kids || isKidsViewerPath(item.to)));

  const matchedIndex = activeBottomNavIndex(items, pathname);
  const activeIndex = Math.max(0, matchedIndex);
  const hasActive = matchedIndex >= 0;

  const tabCount = items.length || 1;
  const tabCenterPct = ((activeIndex + 0.5) * 100) / tabCount;

  if (!items.length) return null;

  return (
    <nav
      data-bottom-nav
      aria-label="Primary"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-50 w-full max-w-full bg-background"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)", paddingInline: "env(safe-area-inset-left, 0px) env(safe-area-inset-right, 0px)" }}
    >
      <div
        className="relative overflow-hidden border-t border-border bg-background"
        style={{ height: BAR_HEIGHT }}
      >
        {/* Sliding active indicator, centered under active tab */}
        <span
          aria-hidden
          className={`pointer-events-none absolute top-0 h-0.5 rounded-b-full bg-live-bright transition-[left,opacity] duration-300 ease-out ${
            hasActive ? "opacity-100" : "opacity-0"
          }`}
          style={{
            width: `${INDICATOR_WIDTH}px`,
            left: `calc(${tabCenterPct}% - ${INDICATOR_WIDTH / 2}px)`,
          }}
        />

        <ul className="grid h-full" style={{ gridTemplateColumns: `repeat(${tabCount}, minmax(0, 1fr))` }}>
          {items.map((item, idx) => {
            const active = idx === activeIndex && hasActive;
            const Icon = bottomNavIcon(item.icon);
            return (
              <li key={`${item.label}-${idx}`} className="flex min-w-0">
                <Link
                  to={item.to as never}
                  aria-current={active ? "page" : undefined}
                  aria-label={item.label}
                  title={item.label}
                  className="group relative flex-1 min-w-0 flex flex-col items-center justify-center gap-1 -outline-offset-4"
                >
                  <Icon aria-hidden="true" className={`size-6 transition-colors duration-200 ${active ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"}`} strokeWidth={active ? 2.4 : 1.8} />
                  <span
                    className={`max-[359px]:hidden text-[10px] font-medium leading-tight truncate max-w-full px-1 transition-colors duration-200 ${
                      active
                        ? "text-foreground"
                        : "text-[color:var(--muted-foreground)] group-hover:text-foreground"
                    }`}
                  >
                    {item.label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
