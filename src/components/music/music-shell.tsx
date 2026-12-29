import { useState, type ReactNode } from "react";
import { Link, useCanGoBack, useRouter, useRouterState } from "@tanstack/react-router";
import { ArrowLeft, Disc3, EyeOff, FileText, Heart, ListMusic, Lock, MessageSquare, Music2, SlidersHorizontal, PanelLeftClose, PanelLeftOpen, Pause, Play, Shield, Shuffle, UserRound } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { BrandLoader } from "@/components/brand-loader";
import { LoadFailed, StateMessage } from "@/components/page-parts";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useFeature } from "@/lib/feature-flags";
import { useMusicCatalog, type MusicCatalog, type MusicSong } from "@/lib/music-catalog";
import type { PlaySource } from "@/lib/music-queue";
import { useMusicPlayer } from "./music-player";
import { useMusicLibrary } from "./use-library";
import { Art } from "./song-list";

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
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const { catalog } = useMusicCatalog(open);
  const { saved, userId } = useMusicLibrary();
  const lists = catalog?.playlists.filter((p) => (p.owner_user_id && p.owner_user_id === userId) || saved.playlists.includes(p.id)) ?? [];
  const side = "flex h-11 items-center gap-3 rounded-md px-3 text-sm text-secondary-foreground hover:bg-surface [&.active]:bg-surface [&.active]:font-semibold [&.active]:text-foreground";
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <div className={open ? `lg:grid ${sidebarOpen ? "lg:grid-cols-[240px_minmax(0,1fr)]" : "lg:grid-cols-[72px_minmax(0,1fr)]"}` : "page-shell"}>
        {open && <aside aria-label="Music sidebar" data-sidebar-open={sidebarOpen} className={`sticky top-16 hidden h-[calc(100dvh-4rem)] flex-col overflow-y-auto border-r border-border/60 pb-28 pt-3 lg:flex ${sidebarOpen ? "px-4" : "px-2"}`}>
          <div className={`mb-3 flex h-11 items-center ${sidebarOpen ? "justify-between" : "justify-center"}`}>
            {sidebarOpen && <p className="pl-3 font-display text-lg font-semibold">LETT Music</p>}
            <Button variant="ghost" size="icon" className="size-11 shrink-0 rounded-full" aria-label={sidebarOpen ? "Close music sidebar" : "Open music sidebar"} aria-expanded={sidebarOpen} aria-controls="music-sidebar-content" onClick={() => setSidebarOpen((value) => !value)}>{sidebarOpen ? <PanelLeftClose className="size-5" /> : <PanelLeftOpen className="size-5" />}</Button>
          </div>
          <div id="music-sidebar-content" className="flex min-h-0 flex-1 flex-col">
          <nav aria-label="Your music"><ul>
            <li><Link to="/music/liked" aria-label="Liked Songs" title={!sidebarOpen ? "Liked Songs" : undefined} className={`${side} ${!sidebarOpen ? "justify-center px-0" : ""}`}><Heart className="size-5 shrink-0" />{sidebarOpen && "Liked Songs"}</Link></li>
            {([["songs", "Songs", Music2], ["albums", "Albums", Disc3], ["artists", "Artists", UserRound], ["playlists", "Playlists", ListMusic]] as const).map(([show, label, Icon]) => <li key={show}><Link to="/music/library" search={{ show }} aria-label={label} title={!sidebarOpen ? label : undefined} className={`${side} ${!sidebarOpen ? "justify-center px-0" : ""}`}><Icon className="size-5 shrink-0" />{sidebarOpen && label}</Link></li>)}
          </ul></nav>
          {sidebarOpen && lists.length > 0 && <nav aria-label="Your playlists" className="mt-6"><h2 className="px-3 pb-2 text-xs font-medium text-muted-foreground">Playlists</h2><ul>{lists.map((p) => <li key={p.id}><Link to="/music/playlist/$id" params={{ id: p.id }} className="flex min-h-11 items-center rounded-md px-3 text-sm text-secondary-foreground hover:bg-surface [&.active]:font-semibold [&.active]:text-foreground"><span className="truncate">{p.title}</span></Link></li>)}</ul></nav>}
          <nav aria-label="Music information" className="mt-auto border-t border-border/60 pt-3">
            {isMusicStaff && <Link to="/music/admin" aria-label="LETT Music Admin" title={!sidebarOpen ? "LETT Music Admin" : undefined} className={`${side} ${!sidebarOpen ? "justify-center px-0" : ""}`}><SlidersHorizontal className="size-5 shrink-0" />{sidebarOpen && "LETT Music Admin"}</Link>}
            {([["/terms", "Terms of use", FileText], ["/privacy", "Privacy policy", Shield], ["/support", "Feedback", MessageSquare]] as const).map(([to, label, Icon]) => <Link key={to} to={to} aria-label={label} title={!sidebarOpen ? label : undefined} className={`${side} ${!sidebarOpen ? "justify-center px-0" : ""}`}><Icon className="size-5 shrink-0" />{sidebarOpen && label}</Link>)}
          </nav>
          </div>
        </aside>}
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
