import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Play, Pause } from "lucide-react";
import type { MusicSong } from "@/lib/music-catalog";
import { songArtists } from "@/lib/music-catalog";
import { Row } from "@/components/row";
import { useMusicPlayer } from "./music-player";
import { Art, SongMenu } from "./song-list";

export function HomeShelf({ title, description, children, empty, landscape = false }: { title: string; description: string; children?: ReactNode; empty?: string; landscape?: boolean }) {
  if (empty) return <section className="mt-10"><h2 className="type-section mb-2">{title}</h2><p className="mb-4 text-sm text-muted-foreground">{description}</p><p className="rounded-lg bg-surface p-5 text-sm text-muted-foreground">{empty}</p></section>;
  return <div className="-mx-[var(--page-pad)] mt-10">
    <Row title={title} subtitle={description} shape={landscape ? "landscape" : "square"}>
      {children}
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