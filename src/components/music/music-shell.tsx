import { useArtistMembership } from "./artist-application";
import { useState, type ReactNode } from "react";
import { Link, useCanGoBack, useRouter, useRouterState } from "@tanstack/react-router";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowLeft, DiscAlbum, EyeOff, FileText, House, LibraryBig, ListMusic, Lock, MessageCircle, MicVocal, Pause, Play, ShieldCheck, Shuffle, SlidersHorizontal } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { BrandLoader } from "@/components/brand-loader";
import { LoadFailed, StateMessage } from "@/components/page-parts";
import { Button } from "@/components/ui/button";
import musicLogo from "@/assets/lett-music-logo.webp.asset.json";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useAuth } from "@/hooks/use-auth";
import { useFeature } from "@/lib/feature-flags";
import { useMusicCatalog, type MusicCatalog, type MusicSong } from "@/lib/music-catalog";
import type { PlaySource } from "@/lib/music-queue";
import { useMusicPlayer } from "./music-player";
import { useMusicLibrary } from "./use-library";
import { Art } from "./song-list";
import { SidebarToggle } from "./sidebar-toggle";

/** Steps back through music, then to the music home, then to Lettflix. */
function BackButton({ pathname, open }: { pathname: string; open: boolean }) {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const home = pathname === "/music";
  return <Button variant="ghost" className="-ml-2 h-11 shrink-0 gap-2 px-2" aria-label={home ? "Back to Lettflix" : "Back"} onClick={() => { if (home) void router.navigate({ to: "/" }); else if (canGoBack) router.history.back(); else void router.navigate({ to: open ? "/music" : "/" }); }}><ArrowLeft className="size-5" /><span className="hidden sm:inline">{home ? "Lettflix" : "Back"}</span></Button>;
}

export function MusicShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname.replace(/\/$/, "") });
  const live = useFeature("music");
  const { isMusicStaff } = useAuth();
  const open = live || isMusicStaff;
  const managed = useArtistMembership().data?.member;
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const wide = useMediaQuery("(min-width: 1024px)");
  const { catalog } = useMusicCatalog(open);
  const { saved, userId } = useMusicLibrary();
  const lists = catalog?.playlists.filter((p) => (p.owner_user_id && p.owner_user_id === userId) || saved.playlists.includes(p.id)) ?? [];
  const row = "group flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm text-secondary-foreground transition-colors duration-200 hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&.active]:bg-surface [&.active]:font-semibold [&.active]:text-foreground [&.active_svg]:text-live-bright";
  const icon = "size-5 shrink-0 transition-colors duration-200";
  const tile = "grid size-8 shrink-0 place-items-center rounded-lg bg-surface transition-colors duration-200 group-hover:bg-elevated group-[.active]:bg-elevated";
  const menu = <>
    <nav aria-label="Music"><ul className="space-y-1">
      <li><Link to="/music" activeOptions={{ exact: true }} className={row}><span className={tile}><House className={icon} /></span>Home</Link></li>
      {([["songs", "Songs", ListMusic], ["albums", "Albums", DiscAlbum], ["artists", "Artists", MicVocal]] as const).map(([section, label, Icon]) => <li key={section}><Link to="/music/browse/$section" params={{ section }} className={row}><span className={tile}><Icon className={icon} /></span>{label}</Link></li>)}
      <li><Link to="/music/library" className={`${row} ${pathname === "/music/liked" ? "active" : ""}`}><span className={tile}><LibraryBig className={icon} /></span>My Library</Link></li>
    </ul></nav>
    {lists.length > 0 && <nav aria-label="Your playlists" className="mt-6"><h2 className="px-3 pb-2 text-xs font-medium text-muted-foreground">Playlists</h2><ul className="space-y-1">{lists.map((p) => <li key={p.id}><Link to="/music/playlist/$id" params={{ id: p.id }} className={row}><span className="truncate">{p.title}</span></Link></li>)}</ul></nav>}
    <nav aria-label="Music information" className="mt-auto pt-8"><ul className="space-y-1 border-t border-border/60 pt-3">
      {managed && <li><Link to="/music/artist-admin" className={row}><span className={tile}><MicVocal className={icon} /></span>Artist dashboard</Link></li>}
      {isMusicStaff && <li><Link to="/music/admin" className={row}><span className={tile}><SlidersHorizontal className={icon} /></span>LETT Music Admin</Link></li>}
      {([["/terms", "Terms of use", FileText], ["/privacy", "Privacy policy", ShieldCheck], ["/support", "Feedback", MessageCircle]] as const).map(([to, label, Icon]) => <li key={to}><Link to={to} className={row}><span className={tile}><Icon className={icon} /></span>{label}</Link></li>)}
    </ul></nav>
  </>;
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader {...(open ? { sidebar: { open: sidebarOpen, toggle: () => setSidebarOpen((value) => !value), drawerOpen: drawerOpen && !wide, openDrawer: () => setDrawerOpen(true) } } : {})} />
      <div className={open ? `sidebar-motion lg:grid lg:transition-[grid-template-columns] ${sidebarOpen ? "lg:grid-cols-[240px_minmax(0,1fr)]" : "lg:grid-cols-[0px_minmax(0,1fr)]"}` : "page-shell"}>
        {open && <aside id="music-sidebar" aria-label="Music sidebar" className={`sidebar-motion sticky top-16 hidden h-[calc(100dvh-4rem)] min-w-0 overflow-hidden transition-[visibility] lg:block ${sidebarOpen ? "" : "invisible"}`}>
          {/* Keeps its full width while the column narrows, so labels slide away instead of wrapping. */}
          <div className={`sidebar-motion flex h-full w-60 flex-col overflow-y-auto border-r border-border/60 px-4 pb-28 pt-3 transition-[translate,opacity] ${sidebarOpen ? "" : "-translate-x-full opacity-0"}`}>
            {menu}
          </div>
        </aside>}
        {open && <DialogPrimitive.Root open={drawerOpen && !wide} onOpenChange={setDrawerOpen}><DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="sidebar-motion fixed inset-0 z-[60] bg-background/70 backdrop-blur-sm data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <DialogPrimitive.Content aria-describedby={undefined} onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setDrawerOpen(false); }} onCloseAutoFocus={(e) => { e.preventDefault(); document.querySelector<HTMLElement>("[data-music-drawer-toggle]")?.focus(); }} className="sidebar-motion fixed inset-y-0 left-0 z-[60] flex w-[min(20rem,85vw)] flex-col rounded-r-2xl bg-background pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] shadow-[var(--shadow-card)] outline-hidden data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=open]:animate-in data-[state=open]:slide-in-from-left">
            <DialogPrimitive.Title className="sr-only">Music menu</DialogPrimitive.Title>
            <div className="flex h-16 shrink-0 items-center gap-2 px-[var(--page-pad)]">
              <DialogPrimitive.Close asChild><SidebarToggle open aria-label="Close music menu" className="-ml-2" /></DialogPrimitive.Close>
              <Link to="/music" aria-label="LETT Music home" className="flex h-11 items-center"><img src={musicLogo.url} alt="LETT Music" className="h-10 w-auto" /></Link>
            </div>
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-3 pb-4 pt-1">{menu}</div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal></DialogPrimitive.Root>}
        <main className="music-main min-w-0">
          <div className="sticky top-16 z-30 flex items-center gap-1 bg-background px-[var(--page-pad)] py-1.5 lg:static">
            {pathname !== "/music" && <BackButton pathname={pathname} open={open} />}
            {!live && isMusicStaff && <span className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground"><EyeOff className="size-4" />Hidden from visitors</span>}
          </div>
          <div className="px-[var(--page-pad)] pb-16 pt-3">{children}</div>
        </main>
      </div>
      <SiteFooter />
    </div>
  );
}

/** Waits for the catalogue, explains failures, and gives Kids and empty catalogues a friendly page. */
export function WithMusic({ children }: { children: (catalog: MusicCatalog) => ReactNode }) {
  const { catalog, loading, failed, kids } = useMusicCatalog();
  if (failed) return <LoadFailed what="LETT Music" />;
  if (loading || !catalog) return <BrandLoader variant="section" label="Loading LETT Music" />;
  if (!catalog.songs.length && kids) return <StateMessage title="No Kids songs yet" description="Songs marked safe for Kids will appear here. Switch profile to hear everything else." action={<Button asChild className="h-11"><Link to="/profiles">Switch profile</Link></Button>} />;
  return children(catalog);
}

export function Missing({ what }: { what: string }) {
  return <StateMessage title={`This ${what} isn't available`} description="It may have been removed, or it isn't out yet." action={<Button asChild className="h-11"><Link to="/music">Go to Music home</Link></Button>} />;
}

/** Cover, words and actions at the top of an artist, album or playlist. */
export function CollectionHeader({ art, round, eyebrow, title, detail, children }: { art: string | null; round?: boolean; eyebrow: string; title: string; detail: ReactNode; children: ReactNode }) {
  return (
    <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:gap-7">
      <Art src={art} alt="" {...(round ? { round } : {})} className={`size-44 sm:size-52 ${round ? "rounded-full" : "rounded-lg"}`} />
      <div className="min-w-0"><p className="text-sm text-secondary-foreground">{eyebrow}</p><h1 className="type-display mt-1 break-words">{title}</h1><div className="mt-2 text-sm text-secondary-foreground">{detail}</div><div className="mt-5 flex flex-wrap items-center gap-2">{children}</div></div>
    </header>
  );
}

export function PlayButtons({ songs, source }: { songs: MusicSong[]; source: PlaySource }) {
  const p = useMusicPlayer();
  const here = !!p.queue.current && p.queue.current.source === source && songs.some((s) => s.id === p.queue.current!.song.id);
  const playing = here && (p.status === "playing" || p.status === "loading");
  const locked = songs.length > 0 && !p.fullAccess && songs.every((s) => !s.free);
  return (
    <>
      <Button className="h-11 px-6" disabled={!songs.length} onClick={() => (here ? p.toggle() : p.play(songs, 0, source, false))}>{playing ? <Pause className="fill-current" /> : <Play className="fill-current" />}{playing ? "Pause" : "Play"}</Button>
      <Button variant="secondary" className="h-11 px-5" disabled={!songs.length} onClick={() => p.play(songs, Math.floor(Math.random() * songs.length), source, true)}><Shuffle />Shuffle</Button>
      {locked && <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><Lock className="size-3.5" />30-second previews</span>}
    </>
  );
}

export function ArtistTile({ artist }: { artist: MusicCatalog["artists"][number] }) {
  return <Link to="/music/artist/$slug" params={{ slug: artist.slug }} className="block min-w-0 rounded-md text-center"><Art src={artist.photo_url} round className="aspect-square h-auto w-full" /><span className="mt-3 block truncate text-sm font-medium">{artist.name}</span><span className="block text-xs text-muted-foreground">Artist</span></Link>;
}
export function AlbumTile({ album, catalog }: { album: MusicCatalog["albums"][number]; catalog: MusicCatalog }) {
  const names = album.artistIds.flatMap((id) => catalog.artists.find((a) => a.id === id)?.name ?? []).join(", ");
  return <Link to="/music/album/$slug" params={{ slug: album.slug }} className="block min-w-0 rounded-md"><Art src={album.cover_url} className="aspect-square h-auto w-full" /><span className="mt-3 block truncate text-sm font-medium">{album.title}</span><span className="block truncate text-xs text-muted-foreground">{names}</span></Link>;
}
export function PlaylistTile({ playlist, catalog }: { playlist: MusicCatalog["playlists"][number]; catalog: MusicCatalog }) {
  const cover = playlist.cover_url ?? catalog.songs.find((s) => playlist.trackIds.includes(s.id))?.cover ?? null;
  return <Link to="/music/playlist/$id" params={{ id: playlist.id }} className="block min-w-0 rounded-md"><Art src={cover} className="aspect-square h-auto w-full" /><span className="mt-3 block truncate text-sm font-medium">{playlist.title}</span><span className="block text-xs text-muted-foreground">{playlist.owner_user_id ? "Your playlist" : "Lettflix"} · {playlist.trackIds.length} {playlist.trackIds.length === 1 ? "song" : "songs"}</span></Link>;
}
export function Shelf({ title, children }: { title: string; children: ReactNode }) {
  return <section className="mt-10"><h2 className="type-section mb-4">{title}</h2><div data-rail="square" className="media-rail scrollbar-none">{children}</div></section>;
}
