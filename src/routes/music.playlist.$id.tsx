import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getMusicShare } from "@/lib/music.functions";
import { shareHead } from "@/lib/music-head";
import { songsByIds, totalTime, type MusicCatalog } from "@/lib/music-catalog";
import { LoadFailed, StateMessage } from "@/components/page-parts";
import { ShareMenu } from "@/components/share-menu";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { CollectionHeader, Missing, PlayButtons, WithMusic } from "@/components/music/music-shell";
import { SongList } from "@/components/music/song-list";
import { useMusicLibrary } from "@/components/music/use-library";

export const Route = createFileRoute("/music/playlist/$id")({
  loader: ({ params }) => getMusicShare({ data: { kind: "playlist", key: params.id } }).catch(() => null),
  head: ({ loaderData }) => shareHead(loaderData ?? null, "Playlist"),
  errorComponent: () => <LoadFailed what="This playlist" />,
  notFoundComponent: () => <Missing what="playlist" />,
  component: Page,
});
function Page() { const { id } = Route.useParams(); return <WithMusic>{(catalog) => <PlaylistPage key={id} catalog={catalog} id={id} />}</WithMusic>; }

function PlaylistPage({ catalog, id }: { catalog: MusicCatalog; id: string }) {
  const { saved, toggle, userId } = useMusicLibrary();
  const client = useQueryClient();
  const navigate = Route.useNavigate();
  const [name, setName] = useState<string | null>(null);
  const [ordering, setOrdering] = useState(false);
  const [busy, setBusy] = useState(false);
  const playlist = catalog.playlists.find((p) => p.id === id);
  if (!playlist) return <Missing what="playlist" />;
  const songs = songsByIds(catalog, playlist.trackIds);
  const mine = !!playlist.owner_user_id && playlist.owner_user_id === userId;
  const on = saved.playlists.includes(playlist.id);
  const change = async (work: PromiseLike<{ error: unknown }>, done?: string) => {
    setBusy(true);
    const { error } = await work;
    if (error) toast.error("That wasn't saved. Try again."); else if (done) toast.success(done);
    await client.invalidateQueries({ queryKey: ["music", "catalog"] });
    setBusy(false);
    return !error;
  };
  const move = (from: number, by: number) => { const order = [...playlist.trackIds]; const [t] = order.splice(from, 1); if (t) order.splice(from + by, 0, t); void change(supabase.from("music_playlist_tracks").upsert(order.map((track_id, position) => ({ playlist_id: id, track_id, position })))); };
  return (
    <>
      <CollectionHeader art={playlist.cover_url ?? songs[0]?.cover ?? null} eyebrow={mine ? "Your playlist · only you can see it" : "Lettflix playlist"} title={playlist.title} detail={<>{playlist.description && <span className="mb-1 block max-w-2xl">{playlist.description}</span>}{songs.length} {songs.length === 1 ? "song" : "songs"} · {totalTime(songs)}</>}>
        <PlayButtons songs={songs} source="playlist" />
        {mine ? <>
          <Button variant="ghost" className="h-11" onClick={() => setName(playlist.title)}><Pencil />Rename</Button>
          {songs.length > 1 && <Button variant="ghost" className="h-11" aria-pressed={ordering} onClick={() => setOrdering(!ordering)}>{ordering ? "Done" : "Change order"}</Button>}
          <AlertDialog><AlertDialogTrigger asChild><Button variant="ghost" className="h-11"><Trash2 />Delete</Button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete {playlist.title}?</AlertDialogTitle><AlertDialogDescription>The songs stay on LETT Music. The playlist can't be brought back.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel className="h-11">Cancel</AlertDialogCancel><AlertDialogAction className="h-11" onClick={() => void change(supabase.from("music_playlists").delete().eq("id", id), "Playlist deleted").then((ok) => { if (ok) void navigate({ to: "/music/library" }); })}>Delete</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
        </> : <><Button variant="secondary" className="h-11" aria-pressed={on} onClick={() => void toggle("playlist", playlist.id)}>{on ? <Check /> : <Plus />}{on ? "Saved" : "Save"}</Button><ShareMenu title={playlist.title} subtitle="Lettflix playlist" verb="Listen to" image={playlist.cover_url} path={`/music/playlist/${id}`} /></>}
      </CollectionHeader>
      {name !== null && <form className="mt-5 flex max-w-xl flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void change(supabase.from("music_playlists").update({ title: name.trim() }).eq("id", id), "Renamed").then((ok) => { if (ok) setName(null); }); }}><input autoFocus required maxLength={120} aria-label="Playlist name" value={name} onChange={(e) => setName(e.target.value)} className="h-11 min-w-0 flex-1 basis-48 rounded-md bg-surface px-3" /><Button className="h-11" disabled={busy}>Save</Button><Button type="button" variant="ghost" className="h-11" onClick={() => setName(null)}>Cancel</Button></form>}
      <div className="mt-8">{!songs.length ? <StateMessage title="This playlist is empty" description="Open the ⋯ menu on any song and choose Add to playlist." />
        : ordering ? <ol>{songs.map((s, i) => <li key={s.id} className="flex min-h-14 items-center gap-1"><span className="min-w-0 flex-1 truncate">{s.title}</span><Button variant="ghost" size="icon" className="size-11" disabled={busy || i === 0} aria-label={`Move ${s.title} up`} onClick={() => move(i, -1)}><ArrowUp /></Button><Button variant="ghost" size="icon" className="size-11" disabled={busy || i === songs.length - 1} aria-label={`Move ${s.title} down`} onClick={() => move(i, 1)}><ArrowDown /></Button></li>)}</ol>
          : <SongList label={`Songs in ${playlist.title}`} songs={songs} source="playlist" {...(mine ? { onRemove: (s) => void change(supabase.from("music_playlist_tracks").delete().eq("playlist_id", id).eq("track_id", s.id), "Removed") } : {})} />}</div>
    </>
  );
}
