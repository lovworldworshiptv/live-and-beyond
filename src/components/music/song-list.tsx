import { useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getSongDownload } from "@/lib/music.functions";
import { Download, Heart, ListEnd, ListPlus, ListStart, Lock, MicVocal, MoreHorizontal, Music2, Pause, Play, Share2, UserRound, Disc3, Info, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatDuration } from "@/lib/music-access";
import { songArtists, useMusicCatalog, type MusicSong } from "@/lib/music-catalog";
import { removeOfflineSong, saveOfflineSong, useOfflineSongs } from "@/lib/music-offline";
import type { PlaySource } from "@/lib/music-queue";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useMusicPlayer } from "./music-player";
import { useMusicLibrary } from "./use-library";

export function Art({ src, className, round, alt = "" }: { src: string | null; className?: string; round?: boolean; alt?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  return <span className={cn("grid shrink-0 place-items-center overflow-hidden bg-elevated text-muted-foreground", round ? "rounded-full" : "rounded-md", className)}>{src && failed !== src ? <img src={src} alt={alt} loading="lazy" onError={() => setFailed(src)} className="size-full object-cover" /> : <Music2 className="size-1/3" aria-hidden="true" />}</span>;
}

export function LikeButton({ song, className }: { song: MusicSong; className?: string }) {
  const { saved, toggle } = useMusicLibrary();
  const liked = saved.tracks.includes(song.id);
  return <Button type="button" variant="ghost" size="icon" className={cn("size-11 rounded-full", className)} aria-pressed={liked} aria-label={`${liked ? "Unlike" : "Like"} ${song.title}`} onClick={() => void toggle("track", song.id)}><Heart className={cn("size-5", liked && "fill-current text-live-bright")} /></Button>;
}

async function shareSong(song: MusicSong) {
  const url = `${window.location.origin}${song.albumSlug ? `/music/album/${song.albumSlug}` : `/music/artist/${song.artistSlug}`}`;
  try {
    if (navigator.share) await navigator.share({ title: song.title, text: `Listen to ${song.title} by ${song.artist} on LETT Music`, url });
    else { await navigator.clipboard.writeText(url); toast.success("Link copied"); }
  } catch (e) { if (!(e instanceof Error) || e.name !== "AbortError") toast.error("Couldn't share. Try again."); }
}

export function SongMenu({ song, open, onOpenChange, onRemove, className, extraItems, onLyrics }: { song: MusicSong; open?: boolean; onOpenChange?: (open: boolean) => void; onRemove?: () => void; className?: string; extraItems?: ReactNode; onLyrics?: () => void }) {
  const player = useMusicPlayer();
  const { catalog } = useMusicCatalog();
  const { saved, toggle, userId } = useMusicLibrary();
  const client = useQueryClient();
  const [credits, setCredits] = useState(false);
  const [savingOffline, setSavingOffline] = useState(false);
  const mine = catalog?.playlists.filter((p) => p.owner_user_id && p.owner_user_id === userId) ?? [];
  const liked = saved.tracks.includes(song.id);
  const offlineIds = useOfflineSongs(userId);
  const isOffline = offlineIds.includes(song.id);

  const openDownload = useServerFn(getSongDownload);
  async function download() {
    if (!userId) { toast("Sign in to save this song offline"); return; }
    if (savingOffline) return;
    setSavingOffline(true);
    try {
      const { url } = await openDownload({ data: { trackId: song.id } });
      if (!url) { toast.error("This song isn't available for offline listening right now."); return; }
      await saveOfflineSong(userId, song.id, url);
      toast.success("Saved for offline listening in LETT Music");
    } catch { toast.error("Couldn't save offline. Try again."); }
    finally { setSavingOffline(false); }
  }
  async function removeOffline() {
    if (!userId) return;
    await removeOfflineSong(userId, song.id);
    toast("Removed from offline downloads");
  }

  async function addTo(playlistId: string | null) {
    if (!userId) { void toggle("track", song.id); return; }
    let id = playlistId, position = mine.find((p) => p.id === playlistId)?.trackIds.length ?? 0;
    if (!id) {
      const made = await supabase.from("music_playlists").insert({ owner_user_id: userId, title: song.title }).select("id").single();
      if (made.error) { toast.error("The playlist wasn't created. Try again."); return; }
      id = made.data.id; position = 0;
    }
    const { error } = await supabase.from("music_playlist_tracks").insert({ playlist_id: id, track_id: song.id, position: Math.max(position, playlistId ? Math.floor(Date.now() / 1000) : 0) });
    if (error?.code === "23505") toast("Already in that playlist");
    else if (error) toast.error("The song wasn't added. Try again.");
    else toast.success(playlistId ? "Added to playlist" : "New playlist made. Rename it in your library");
    void client.invalidateQueries({ queryKey: ["music", "catalog"] });
  }

  return (
    <>
      <DropdownMenu {...(open === undefined ? {} : { open })} {...(onOpenChange ? { onOpenChange } : {})}>
        <DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="icon" className={cn("size-11 rounded-full", className)} aria-label={`More for ${song.title}`}><MoreHorizontal className="size-5" /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="z-[80] w-60 [&_[role=menuitem]]:min-h-11">
          <DropdownMenuItem onSelect={() => player.playNext(song)}><ListStart />Play next</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => player.addToQueue(song)}><ListEnd />Add to queue</DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger className="min-h-11 gap-2"><ListPlus className="size-4" />Add to playlist</DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="z-[90] max-h-72 w-56 overflow-y-auto [&_[role=menuitem]]:min-h-11">
              <DropdownMenuItem onSelect={() => void addTo(null)}>New playlist</DropdownMenuItem>
              {mine.map((p) => <DropdownMenuItem key={p.id} onSelect={() => void addTo(p.id)}><span className="truncate">{p.title}</span></DropdownMenuItem>)}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuItem onSelect={() => void toggle("track", song.id)}><Heart className={liked ? "fill-current" : ""} />{liked ? "Unlike" : "Like"}</DropdownMenuItem>
          {onRemove && <DropdownMenuItem onSelect={onRemove}><Trash2 />Remove from playlist</DropdownMenuItem>}
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild><Link to="/music/artist/$slug" params={{ slug: song.artistSlug }} onClick={() => player.setPanel(null)}><UserRound />Go to artist</Link></DropdownMenuItem>
          {song.albumSlug && <DropdownMenuItem asChild><Link to="/music/album/$slug" params={{ slug: song.albumSlug }} onClick={() => player.setPanel(null)}><Disc3 />Go to album</Link></DropdownMenuItem>}
          <DropdownMenuItem onSelect={() => { if (onLyrics) { onLyrics(); return; } if (player.queue.current?.song.id !== song.id) player.play([song], 0, "other"); if (userId) player.setPanel("lyrics"); }}><MicVocal />{onLyrics && player.panel === "lyrics" ? "Hide lyrics" : "View lyrics"}</DropdownMenuItem>
          {isOffline ? <DropdownMenuItem onSelect={() => void removeOffline()}><Trash2 />Remove offline download</DropdownMenuItem>
            : song.download ? <DropdownMenuItem disabled={savingOffline} onSelect={() => void download()}><Download />{savingOffline ? "Saving offline…" : "Download offline"}</DropdownMenuItem> : null}
          <DropdownMenuItem onSelect={() => setCredits(true)}><Info />View credits</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void shareSong(song)}><Share2 />Share</DropdownMenuItem>
          {extraItems}
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={credits} onOpenChange={setCredits}>
        <DialogContent className="z-[90] max-w-sm"><DialogHeader><DialogTitle>{song.title}</DialogTitle><DialogDescription>Credits</DialogDescription></DialogHeader>
          <dl className="space-y-3 text-sm">
            {[["Performed by", songArtists(song)], ["Produced by", song.people.filter((p) => p.role === "producer").map((p) => p.name).join(", ")], ["Written by", song.people.filter((p) => p.role === "writer").map((p) => p.name).join(", ")], ["More credits", song.credits], ["Copyright", song.copyright]].map(([term, text]) => text ? <div key={term}><dt className="text-xs text-muted-foreground">{term}</dt><dd className="whitespace-pre-line">{text}</dd></div> : null)}
          </dl></DialogContent>
      </Dialog>
    </>
  );
}

export function SongRow({ song, songs, index, source, numbered, trailing, onRemove }: { song: MusicSong; songs: MusicSong[]; index: number; source: PlaySource; numbered?: boolean; trailing?: ReactNode; onRemove?: () => void }) {
  const player = useMusicPlayer();
  const [menu, setMenu] = useState(false);
  const press = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const current = player.queue.current?.song.id === song.id;
  const playing = current && (player.status === "playing" || player.status === "loading");
  const locked = !song.free && !player.fullAccess;
  const cancel = () => { if (press.current) clearTimeout(press.current); press.current = null; };
  return (
    <li className="group grid grid-cols-[minmax(0,1fr)_auto_auto] items-center rounded-md hover:bg-surface sm:grid-cols-[minmax(0,1fr)_auto_4rem_auto]"
      onContextMenu={(e) => { e.preventDefault(); cancel(); setMenu(true); }}
      onTouchStart={() => { held.current = false; press.current = setTimeout(() => { held.current = true; setMenu(true); }, 550); }} onTouchMove={cancel} onTouchEnd={cancel} onTouchCancel={cancel}>
      <button type="button" aria-label={`${playing ? "Pause" : "Play"} ${song.title} by ${songArtists(song)}${locked ? ", 30-second preview" : ""}`} aria-current={current || undefined}
        className="flex min-h-16 min-w-0 items-center gap-3 rounded-md px-2 text-left"
        onClick={() => { if (held.current) { held.current = false; return; } if (current) player.toggle(); else player.play(songs, index, source); }}>
        {numbered ? <span className="grid w-7 shrink-0 place-items-center text-sm tabular-nums text-muted-foreground">{playing ? <Pause className="size-4 fill-current text-foreground" /> : current ? <Play className="size-4 fill-current text-foreground" /> : song.number < 9999 ? song.number : index + 1}</span>
          : <span className="relative"><Art src={song.cover} className="size-12" />{(playing || current) && <span className="absolute inset-0 grid place-items-center rounded-md bg-background/60">{playing ? <Pause className="size-5 fill-current" /> : <Play className="size-5 fill-current" />}</span>}</span>}
        <span className="min-w-0"><span className={cn("block truncate text-[15px] font-medium", current && "text-live-bright")}>{song.title}</span><span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">{locked && <span className="inline-flex shrink-0 items-center gap-1"><Lock className="size-3" />30-second preview ·</span>}<span className="truncate">{songArtists(song)}</span></span></span>
      </button>
      {trailing ?? <LikeButton song={song} />}
      <span className="hidden text-right text-sm tabular-nums text-muted-foreground sm:block">{formatDuration(song.duration)}</span>
      <SongMenu song={song} open={menu} onOpenChange={setMenu} {...(onRemove ? { onRemove } : {})} />
    </li>
  );
}
export function SongList({ songs, source, numbered, onRemove, label }: { songs: MusicSong[]; source: PlaySource; numbered?: boolean; onRemove?: (song: MusicSong) => void; label: string }) {
  return <ol aria-label={label} className="-mx-2">{songs.map((s, i) => <SongRow key={s.id} song={s} songs={songs} index={i} source={source} {...(numbered ? { numbered } : {})} {...(onRemove ? { onRemove: () => onRemove(s) } : {})} />)}</ol>;
}

/** Main round play control: also shows loading and retry states. */
export function PlayPause({ className, icon = "size-6" }: { className?: string; icon?: string }) {
  const { status, toggle } = useMusicPlayer();
  const label = status === "playing" ? "Pause" : status === "error" ? "Try again" : status === "loading" ? "Loading, pause" : "Play";
  return <Button type="button" size="icon" className={cn("shrink-0 rounded-full bg-foreground text-background hover:bg-foreground/90", className)} aria-label={label} onClick={toggle}>{status === "loading" ? <Loader2 className={cn(icon, "animate-spin")} /> : status === "playing" ? <Pause className={cn(icon, "fill-current")} /> : <Play className={cn(icon, "ml-0.5 fill-current")} />}</Button>;
}
