import { Link, useRouterState } from "@tanstack/react-router";
import { bottomNavIcon } from "@/lib/bottom-nav-icons";
import { useCmsSetting } from "@/lib/cms-catalog";
import { useFeatureFlags, isPathEnabled } from "@/lib/feature-flags";
import { defaultBottomNav, type BottomNavConfig } from "@/lib/homepage-defaults";
import { activeBottomNavIndex, usableBottomNavItems } from "@/lib/bottom-navigation";
import { useViewerProfiles } from "@/lib/viewer-profiles";
import { isKidsViewerPath } from "@/lib/viewer-content";

// Locked bar height (content area, excluding safe-area inset).
const BAR_HEIGHT = "64px";
// Indicator width — centered under each tab via calc().
const INDICATOR_WIDTH = 28; // px

export function MobileBottomNav() {
  const { value: config } = useCmsSetting<BottomNavConfig>("bottomNav", defaultBottomNav);
  const { flags } = useFeatureFlags();
  const { active } = useViewerProfiles();
  const configured = usableBottomNavItems(config?.items?.length ? config.items : defaultBottomNav.items);
  const items = configured.filter((item) => isPathEnabled(flags, item.to) && (!active?.kids || isKidsViewerPath(item.to)));

  const pathname = useRouterState({ select: (s) => s.location.pathname });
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
      className="lg:hidden fixed bottom-0 left-0 right-0 z-50 w-full max-w-full"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div
        className="relative border-t border-border bg-background/90 backdrop-blur-xl shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.6)] overflow-hidden"
        style={{ height: BAR_HEIGHT }}
      >
        {/* Sliding active indicator, centered under active tab */}
        <span
          aria-hidden
          className={`pointer-events-none absolute top-1 h-1 rounded-full bg-primary/80 shadow-[0_0_12px_var(--primary)] transition-[left,opacity] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${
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
                  className="group relative flex-1 min-w-0 flex flex-col items-center justify-center gap-1 outline-none"
                >
                  <span
                    className={`relative grid place-items-center size-9 rounded-xl transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                      active
                        ? "bg-[image:var(--gradient-live)] text-primary-foreground shadow-[0_10px_25px_-8px_var(--primary)] scale-110 -translate-y-1.5"
                        : "text-[color:var(--secondary-foreground)] translate-y-0 group-hover:text-foreground group-active:scale-95"
                    }`}
                  >
                    <Icon
                      className={`transition-all duration-300 ${active ? "size-[18px]" : "size-5"}`}
                      strokeWidth={active ? 2.4 : 2}
                    />
                  </span>
                  <span
                    key={active ? "on" : "off"}
                    className={`max-[359px]:hidden text-[10.5px] font-semibold leading-none tracking-wide truncate max-w-full px-1 transition-colors duration-300 ${
                      active
                        ? "text-foreground animate-fade-in"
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
