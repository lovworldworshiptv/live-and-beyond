import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Play, Pause } from "lucide-react";
import type { MusicSong } from "@/lib/music-catalog";
import { songArtists } from "@/lib/music-catalog";
import { Button } from "@/components/ui/button";
import { Row } from "@/components/row";
import { useMusicPlayer } from "./music-player";
import { Art, SongMenu } from "./song-list";

export function HomeShelf({ title, description, to, tiles, empty, landscape = false }: { title: string; description: string; to: string; tiles: ReactNode[]; empty: string; landscape?: boolean }) {
  const all = <Button asChild variant="ghost" className="-mr-3 h-11 px-3 text-secondary-foreground"><Link to={to as never} aria-label={`See all: ${title}`}>See all<ChevronRight aria-hidden="true" /></Link></Button>;
  if (!tiles.length) return <section className="mt-10"><div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4"><div className="min-w-0"><h2 className="type-section">{title}</h2><p className="mt-1 hidden text-sm text-muted-foreground sm:block">{description}</p></div>{all}</div><p className="rounded-lg bg-surface p-5 text-sm text-muted-foreground">{empty}</p></section>;
  return <div className="-mx-[var(--page-pad)] mt-10">
    <Row title={title} subtitle={description} shape={landscape ? "landscape" : "square"} action={all}>
      {tiles}
    </Row>
  </div>;
}

export function HomeSongTile({ song, songs, index, ranked = false }: { song: MusicSong; songs: MusicSong[]; index: number; ranked?: boolean }) {
  const player = useMusicPlayer();
  const current = player.queue.current?.song.id === song.id;
  const playing = current && player.status === "playing";
  return <div className="min-w-0">
    <button type="button" aria-label={`${playing ? "Pause" : "Play"} ${song.title} by ${songArtists(song)}`} onClick={() => current ? player.toggle() : player.play(songs, index, "other")} className="group relative block w-full rounded-md text-left focus-visible:outline-2 focus-visible:outline-ring">
      <Art src={song.cover} className="aspect-square h-auto w-full" />
      {ranked && <span className="absolute left-2 top-2 grid size-8 place-items-center rounded-full bg-background/90 text-sm font-semibold tabular-nums">{index + 1}</span>}
      <span className="absolute bottom-2 right-2 grid size-11 place-items-center rounded-full bg-foreground text-background">{playing ? <Pause className="size-5 fill-current" /> : <Play className="ml-0.5 size-5 fill-current" />}</span>
    </button>
    <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-1">
      <div className="min-w-0 pt-1"><span className={`block truncate text-sm font-medium ${current ? "text-live-bright" : "text-foreground"}`}>{song.title}</span><Link to="/music/artist/$slug" params={{ slug: song.artistSlug }} className="mt-1 block truncate text-xs text-muted-foreground hover:text-foreground">{songArtists(song)}</Link></div>
      <SongMenu song={song} />
    </div>
  </div>;
}