import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Search, LogOut, PanelLeftClose, PanelLeftOpen, ShieldCheck, ChevronDown, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import logoHorizontal from "@/assets/lettflix-horizontal.png.asset.json";
import musicLogo from "@/assets/lett-music-logo.webp.asset.json";
import { useProfile } from "@/lib/personal";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import { useCmsSetting } from "@/lib/cms-catalog";
import { defaultNav, type NavConfig } from "@/lib/homepage-defaults";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { SearchDialog } from "@/components/search-dialog";
import { NotificationBell } from "@/components/notification-bell";
import { UserAvatar } from "@/components/user-avatar";
import { personName, useAccountProfile } from "@/lib/account-profile";
import { useFeatureFlags, isPathEnabled } from "@/lib/feature-flags";
import { GetAppButton } from "@/components/get-app-button";
import { useViewerProfiles } from "@/lib/viewer-profiles";
import { activeBottomNavIndex, isMusicPath, showsMusicMenu, MUSIC_NAV } from "@/lib/bottom-navigation";
import { isKidsViewerPath } from "@/lib/viewer-content";


export function SiteHeader({ overlay = false, sidebar }: { overlay?: boolean; sidebar?: { open: boolean; toggle: () => void } }) {
  const { value: nav } = useCmsSetting<NavConfig>("nav", defaultNav);
  const { flags, loaded: flagsLoaded } = useFeatureFlags();
  const { user, isAdmin, isCreator, isLettflixStaff, isMusicStaff, signOut } = useAuth();
  const { active: viewer } = useViewerProfiles();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const inMusic = showsMusicMenu(pathname, isMusicStaff || isPathEnabled(flags, "/music"), flagsLoaded);
  const navItems: NavConfig["items"] = inMusic ? MUSIC_NAV.map(({ label, to }) => ({ label, to })) : nav.items
    .filter((i) => isPathEnabled(flags, i.to) && (!viewer?.kids || isKidsViewerPath(i.to)))
    .map((i) => ({ ...i, children: i.children?.filter((c) => isPathEnabled(flags, c.to) && (!viewer?.kids || isKidsViewerPath(c.to))) }));
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (!overlay) return;
    const onScroll = () => setScrolled(window.scrollY > 120);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [overlay]);

  const { profile } = useProfile();
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  // Lettflix and LETT Music each search only their own catalogue.
  const openSearch = useRef(() => {});
  openSearch.current = () => {
    if (!inMusic) { setSearchOpen((v) => !v); return; }
    const field = document.getElementById("music-search");
    if (field) field.focus();
    else void navigate({ to: "/music/search", hash: "find" });
  };
  const searchLabel = inMusic ? "Search LETT Music" : "Search";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        openSearch.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);


  const { profile: account, avatarSrc } = useAccountProfile();
  const displayName = user ? personName(viewer?.name, account?.display_name, user) : profile.displayName;
  const handle = viewer ? "Viewing profile on this device" : user?.email ?? profile.handle;
  const initial = (displayName as string).charAt(0).toUpperCase();

  async function onSignOut() {
    await signOut();
    toast("Signed out");
    navigate({ to: "/" });
  }

  const isActive = (to: string) =>
    inMusic ? MUSIC_NAV[activeBottomNavIndex(MUSIC_NAV, pathname)]?.to === to :
    !to ? false : to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(to + "/");

  return (
    <>
      <header
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
        className={
          overlay
            ? `fixed top-0 inset-x-0 z-50 transition-colors duration-200 ${scrolled ? "bg-background" : "bg-transparent"}`
            : "sticky top-0 z-50 bg-background"
        }
      >
      <div className="page-shell h-16 grid grid-cols-[minmax(0,1fr)_auto] sm:flex items-center gap-1 sm:gap-4 lg:gap-8">

        <div className="flex min-w-0 shrink-0 items-center gap-2">
        {sidebar && <Button variant="ghost" size="icon" className="-ml-2 hidden size-11 shrink-0 rounded-full lg:inline-flex" aria-label={sidebar.open ? "Close music sidebar" : "Open music sidebar"} aria-expanded={sidebar.open} aria-controls="music-sidebar" onClick={sidebar.toggle}><span className="grid place-items-center *:col-start-1 *:row-start-1"><PanelLeftClose className={`sidebar-motion size-5 transition-opacity ${sidebar.open ? "" : "opacity-0"}`} /><PanelLeftOpen className={`sidebar-motion size-5 transition-opacity ${sidebar.open ? "opacity-0" : ""}`} /></span></Button>}
        <Link to={inMusic ? "/music" : "/"} aria-label={inMusic ? "LETT Music home" : "Lettflix home"} className="flex h-11 min-w-0 shrink-0 items-center">
          <img src={isMusicPath(pathname) ? musicLogo.url : logoHorizontal.url} alt={isMusicPath(pathname) ? "LETT Music" : "Lettflix"} className={`h-10 w-auto max-w-full object-contain lg:h-11 ${sidebar ? `sidebar-motion lg:object-cover lg:object-left lg:transition-[width] ${sidebar.open ? "lg:w-[134px]" : "lg:w-[46px]"}` : ""}`} />
        </Link>
        </div>

        <nav aria-label={inMusic ? "LETT Music menu" : "Main menu"} className="hidden lg:flex items-center gap-1 text-sm">
          {navItems.map((item) => {
            const children = item.children?.filter((c) => c.label && c.to) ?? [];
            const active = isActive(item.to) || children.some((c) => isActive(c.to));
            return (
              <div key={item.label} className="relative group">
                <Link
                  to={item.to as never}
                  className={`inline-flex h-11 items-center gap-1 rounded-md px-3 transition-colors duration-200 ${
                    active
                      ? "font-semibold text-foreground"
                      : "text-[color:var(--secondary-foreground)] hover:text-foreground"
                  }`}
                >
                  {item.label}
                  {children.length > 0 && (
                    <ChevronDown className="size-3.5 transition-transform duration-200 group-hover:rotate-180" />
                  )}
                </Link>
                {children.length > 0 && (
                  <div className="absolute left-0 top-full pt-2 opacity-0 invisible translate-y-1 transition-all duration-200 group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:visible group-focus-within:translate-y-0">
                    <div className="min-w-48 rounded-lg bg-elevated p-1.5 shadow-[var(--shadow-card)]">
                      {children.map((c) => (
                        <Link
                          key={c.label}
                          to={c.to as never}
                          className={`flex h-11 items-center rounded-md px-3 text-sm transition-colors ${
                            isActive(c.to)
                              ? "font-semibold text-foreground"
                              : "text-[color:var(--secondary-foreground)] hover:text-foreground hover:bg-surface"
                          }`}
                        >
                          {c.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </nav>


        <div className="ml-auto flex min-w-0 items-center sm:gap-2">
          <GetAppButton compact />
          <button
            onClick={() => openSearch.current()}
            className="hidden md:flex min-w-0 flex-1 items-center gap-2 px-3 h-11 rounded-md bg-surface text-sm text-[color:var(--secondary-foreground)] hover:text-foreground hover:bg-elevated transition md:w-44 lg:w-56 xl:w-64 overflow-hidden"
            aria-label={searchLabel}
          >
            <Search className="size-4 shrink-0" />
            <span className="truncate whitespace-nowrap">{inMusic ? "Search songs, artists, playlists…" : "Search titles, channels, podcasts…"}</span>
            <kbd className="ml-auto hidden xl:inline-flex shrink-0 items-center rounded border border-border px-1.5 py-0.5 text-[10px] text-[color:var(--muted-foreground)]">
              ⌘K
            </kbd>
          </button>
          <button
            onClick={() => openSearch.current()}
            className="md:hidden size-11 shrink-0 grid place-items-center rounded-md hover:bg-elevated transition"
            aria-label={searchLabel}
          >
            <Search className="size-5" />
          </button>

          <NotificationBell />

          {!user ? (
            <Button asChild className="h-11 max-[359px]:size-11 max-[359px]:px-0 ml-1 px-4 sm:px-5 shrink-0" aria-label="Sign in" title="Sign in">
            <Link
              to="/auth"
            >
              <LogIn className="hidden max-[359px]:block size-4" /><span className="max-[359px]:hidden">Sign in</span>
            </Link>
            </Button>
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="group/avatar grid size-11 shrink-0 place-items-center rounded-full text-sm font-semibold text-primary-foreground"
                  aria-label="Profile"
                >
                  <UserAvatar src={viewer ? null : avatarSrc} name={initial} className="size-9 text-sm ring-2 ring-transparent transition-shadow duration-200 group-hover/avatar:ring-foreground" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="font-semibold">{displayName}</div>
                  <div className="text-xs text-[color:var(--muted-foreground)] font-normal truncate">
                    {handle}
                  </div>
                  {isAdmin && (
                    <div className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-live-bright">
                      <ShieldCheck className="size-3" /> Admin
                    </div>
                  )}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/profile">My Profile</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/profiles">Switch profile</Link>
                </DropdownMenuItem>
                {(isMusicStaff || isPathEnabled(flags, "/music")) && (
                  <DropdownMenuItem asChild>
                    <Link to="/music">LETT Music{!isPathEnabled(flags, "/music") && <span className="ml-auto text-xs text-muted-foreground">Hidden</span>}</Link>
                  </DropdownMenuItem>
                )}
                {isPathEnabled(flags, "/games") && (
                  <DropdownMenuItem asChild>
                    <Link to="/games">Games</Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem asChild>
                  <Link to="/account">Account & Settings</Link>
                </DropdownMenuItem>
                {(isCreator || isLettflixStaff || isMusicStaff) && <DropdownMenuSeparator />}
                {isCreator && (isLettflixStaff || isPathEnabled(flags, "/studio")) && (
                  <DropdownMenuItem asChild>
                    <Link to="/studio">Creator Studio</Link>
                  </DropdownMenuItem>
                )}
                {isLettflixStaff && (
                  <DropdownMenuItem asChild>
                    <Link to="/admin">Lettflix Admin</Link>
                  </DropdownMenuItem>
                )}
                {isMusicStaff && (
                  <DropdownMenuItem asChild>
                    <Link to="/music/admin">LETT Music Admin</Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={onSignOut} className="text-destructive">
                  <LogOut className="size-4" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
      </header>
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      <MobileBottomNav />

    </>
  );
}
