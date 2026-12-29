import { useState } from "react";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getMusicPlayback, viewIdentityDocument } from "@/lib/music.functions";
import { formatDuration } from "@/lib/music-access";
import { countryName } from "@/lib/country-codes";
import { readTimed } from "@/lib/music-lyrics";
import { pauseOtherMedia } from "@/lib/media-playback";
import { BrandLoader } from "@/components/brand-loader";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { area, attempt, Editor, field, Labelled, musicMeta, Nothing, type Artist } from "./shared";

/** Songs in a proposed playlist, by ID only: their titles are looked up, never taken from the proposal. */
const songIds = (proposed: unknown) => ((proposed as { songs?: { id: string }[] } | null)?.songs ?? []).map((s) => s.id);

export const approvalsQuery = queryOptions({
  queryKey: ["admin-music", "approvals"], meta: musicMeta,
  queryFn: async () => {
    const [applications, tracks, albums, lyrics, revisions, features, playlists] = await Promise.all([
      supabase.from("music_artist_applications").select("*").eq("status", "submitted").order("created_at"),
      supabase.from("music_tracks").select("*").eq("status", "submitted").is("deleted_at", null).order("updated_at"),
      supabase.from("music_albums").select("*").eq("status", "submitted").is("deleted_at", null).order("updated_at"),
      supabase.from("music_lyrics").select("*, music_tracks(title, primary_artist_id)").eq("status", "submitted").order("updated_at"),
      supabase.from("music_revisions").select("*").eq("status", "submitted").order("created_at"),
      supabase.from("music_feature_requests").select("*, music_albums(title), music_tracks(title)").eq("status", "submitted").order("created_at"),
      supabase.from("music_playlist_revisions").select("*, music_playlists(title, description, cover_url, music_playlist_tracks(position, track_id))").eq("status", "submitted").order("created_at"),
    ]);
    for (const r of [applications, tracks, albums, lyrics, revisions, features, playlists]) if (r.error) throw new Error(r.error.message);
    const ids = (type: string[]) => (revisions.data ?? []).filter((r) => type.includes(r.entity_type)).map((r) => r.entity_id);
    const [oldTracks, oldAlbums, oldArtists, oldLyrics, people, albumPeople, listSongs] = await Promise.all([
      supabase.from("music_tracks").select("*").in("id", ids(["track", "lyrics", "takedown"])), supabase.from("music_albums").select("*").in("id", [...ids(["album", "takedown"]), ...(tracks.data ?? []).flatMap((t) => t.album_id ?? [])]),
      supabase.from("music_artists").select("*").in("id", ids(["artist"])), supabase.from("music_lyrics").select("*").in("track_id", ids(["lyrics"])),
      supabase.from("music_track_artists").select("track_id, artist_id, role").in("track_id", [...(tracks.data ?? []).map((t) => t.id), ...ids(["track"])]).order("position"),
      supabase.from("music_album_artists").select("album_id, artist_id, role").in("album_id", ids(["album"])).order("position"),
      supabase.from("music_tracks").select("id, title").in("id", (playlists.data ?? []).flatMap((p) => [...(p.music_playlists?.music_playlist_tracks ?? []).map((t) => t.track_id), ...songIds(p.proposed)])),
    ]);
    for (const r of [oldTracks, oldAlbums, oldArtists, oldLyrics, people, albumPeople, listSongs]) if (r.error) throw new Error(r.error.message);
    const current: Record<string, Record<string, unknown>> = {};
    for (const row of [...(oldTracks.data ?? []), ...(oldAlbums.data ?? []), ...(oldArtists.data ?? [])]) current[row.id] = { ...row, artists: [...(people.data ?? []).filter((p) => p.track_id === row.id), ...(albumPeople.data ?? []).filter((p) => p.album_id === row.id)] };
    for (const row of oldLyrics.data ?? []) current[`lyrics:${row.track_id}`] = row;
    return { applications: applications.data ?? [], tracks: tracks.data ?? [], albums: albums.data ?? [], lyrics: lyrics.data ?? [], revisions: revisions.data ?? [], features: features.data ?? [], people: people.data ?? [], playlists: playlists.data ?? [], songTitles: new Map((listSongs.data ?? []).map((s) => [s.id, s.title])), current };
  },
});
/** Number waiting, for the admin menu. */
export const approvalsCount = (d: Awaited<ReturnType<NonNullable<typeof approvalsQuery.queryFn>>> | undefined) => (d ? d.applications.length + d.tracks.length + d.albums.length + d.lyrics.length + d.revisions.length + d.features.length + d.playlists.length : 0);

const show = (key: string, value: unknown): string => {
  if (key === "synced_lines") return readTimed(value)?.map((l) => `${l.at.toFixed(1)}s ${l.text}`).join("\n") ?? "No timing";
  if (value === null || value === undefined || value === "") return "Empty";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return typeof value === "object" ? Object.entries(value as object).map(([k, v]) => `${k}: ${String(v)}`).join("\n") || "Empty" : String(value);
};
function Value({ name, value }: { name: string; value: unknown }) {
  if (name.endsWith("_url") && typeof value === "string" && value) return <img src={value} alt="" className="max-h-40 rounded-md object-contain" />;
  return <span className="whitespace-pre-line break-words">{show(name, value)}</span>;
}

/** What was filled in, so nothing (such as "Safe for Kids") is approved unseen. */
function Details({ rows }: { rows: [string, string | null | undefined][] }) {
  return <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">{rows.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="break-words">{value || "Not given"}</dd></div>)}</dl>;
}

function Changes({ before, after }: { before: Record<string, unknown>; after: Record<string, unknown> }) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[30rem] table-fixed text-left"><thead className="text-xs text-muted-foreground"><tr><th className="w-28 pb-2">Detail</th><th className="pb-2">Now</th><th className="pb-2">Proposed</th></tr></thead><tbody>{Object.entries(after).map(([k, v]) => <tr key={k} className="border-t border-border/60 align-top"><td className="py-2 pr-2 capitalize text-muted-foreground">{k === "artists" ? "Other artists" : k.replace(/_url$/, "").replaceAll("_", " ")}</td><td className="py-2 pr-3"><Value name={k} value={before[k]} /></td><td className="py-2 font-medium"><Value name={k} value={v} /></td></tr>)}</tbody></table></div>;
}

type Rejecting = { title: string; run: (reason: string) => PromiseLike<{ error: { message: string } | null }> };
export function ApprovalsPanel({ artists }: { artists: Artist[] }) {
  const client = useQueryClient();
  const query = useQuery(approvalsQuery);
  const openPlayback = useServerFn(getMusicPlayback);
  const openDocument = useServerFn(viewIdentityDocument);
  const [rejecting, setRejecting] = useState<Rejecting | null>(null);
  const [reason, setReason] = useState("");
  const [playing, setPlaying] = useState<{ id: string; url: string } | null>(null);
  const [link, setLink] = useState<Record<string, string>>({});
  const [rights, setRights] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const nameOf = (id: string) => artists.find((a) => a.id === id)?.name ?? "Unknown artist";
  const named = (row: Record<string, unknown>) => (Array.isArray(row["artists"]) ? { ...row, artists: (row["artists"] as { artist_id: string; role: string }[]).map((p) => `${nameOf(p.artist_id)} (${p.role})`).join("\n") } : row);
  const decide = async (run: () => PromiseLike<{ error: { message: string } | null }>, done: string) => { setBusy(true); const ok = await attempt(run, done); setBusy(false); await client.invalidateQueries({ queryKey: ["admin-music"] }); return ok; };
  if (query.isPending) return <BrandLoader variant="section" label="Loading approvals" />;
  if (query.isError) return <div><p>Approvals didn't load.</p><Button className="mt-3 h-11" onClick={() => void query.refetch()}>Try again</Button></div>;
  const d = query.data;
  const actions = (title: string, approve: () => PromiseLike<{ error: { message: string } | null }>, reject: Rejecting["run"]) => <div className="flex shrink-0 gap-2"><Button className="h-11" disabled={busy} aria-label={`Approve ${title}`} onClick={() => void decide(approve, `${title} approved`)}>Approve</Button><Button variant="outline" className="h-11" disabled={busy} aria-label={`Send back ${title}`} onClick={() => { setReason(""); setRejecting({ title, run: reject }); }}>Send back</Button></div>;
  const card = (key: string, kind: string, title: string, by: string, buttons: React.ReactNode, body?: React.ReactNode) => <li key={key} className="rounded-xl border border-border bg-surface/50 p-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><p className="text-xs text-muted-foreground">{kind}</p><h3 className="break-words font-semibold">{title}</h3><p className="text-sm text-secondary-foreground">{by}</p></div>{buttons}</div>{body && <div className="mt-4 text-sm">{body}</div>}</li>;
  const listen = async (id: string) => { try { const r = await openPlayback({ data: { trackId: id } }); if (r.mode !== "none") setPlaying({ id, url: r.url }); else toast.error("This song has no file."); } catch { toast.error("Couldn't play this song. Try again."); } };
  return (
    <div className="space-y-4">
      {!approvalsCount(d) && <Nothing>Nothing is waiting for you.</Nothing>}
      <ul className="space-y-3">
        {d.applications.map((a) => card(a.id, "Artist application", a.artist_name, new Date(a.created_at).toLocaleDateString(),
          actions(a.artist_name, () => supabase.rpc("music_review_application", { _id: a.id, _approve: true, _artist_id: (link[a.id] || null) as string, _reason: "" }), (r) => supabase.rpc("music_review_application", { _id: a.id, _approve: false, _artist_id: null as unknown as string, _reason: r })),
          <div className="space-y-3">{a.message && <p className="whitespace-pre-line">{a.message}</p>}<p className="flex flex-wrap gap-x-4">{Object.entries((a.social_links ?? {}) as Record<string, string>).filter(([, u]) => /^https?:/i.test(u)).map(([k, u]) => <a key={k} href={u} target="_blank" rel="noreferrer noopener" className="inline-flex min-h-11 items-center capitalize text-link">{k}</a>)}</p>
            <div className="flex flex-wrap items-end gap-3">{a.identity_path && <Button variant="outline" className="h-11" onClick={() => { const tab = window.open("", "_blank"); void openDocument({ data: { applicationId: a.id } }).then(({ url }) => { if (url && tab) { tab.opener = null; tab.location.href = url; } else { tab?.close(); toast.error("The document is no longer available."); } }, () => { tab?.close(); toast.error("Couldn't open the document. Try again."); }); }}>View proof of identity</Button>}
              <label className="min-w-52 text-xs text-muted-foreground">Artist page<select className={`${field} mt-1 text-foreground`} value={link[a.id] ?? ""} onChange={(e) => setLink({ ...link, [a.id]: e.target.value })}><option value="">Create a new page</option>{artists.filter((x) => !x.deleted_at).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label></div></div>))}
        {d.tracks.map((t) => card(t.id, "Song", t.title, nameOf(t.primary_artist_id),
          actions(t.title, () => supabase.from("music_tracks").update({ status: "approved", ...(rights[t.id] && !t.rights_confirmed_at ? { rights_confirmed_at: new Date().toISOString() } : {}) }).eq("id", t.id), (r) => supabase.from("music_tracks").update({ status: "rejected", rejection_reason: r }).eq("id", t.id)),
          <div className="space-y-3">{(t.cover_url ?? d.current[t.album_id ?? ""]?.["cover_url"]) ? <img src={String(t.cover_url ?? d.current[t.album_id ?? ""]?.["cover_url"])} alt="" className="size-28 rounded-md object-cover" /> : <p>No cover yet</p>}
            <Details rows={[["Safe for Kids", t.kids_safe ? "Yes, says the artist" : "No"], ["Album", t.album_id ? String(d.current[t.album_id]?.["title"] ?? "Unknown") : "None"], ["Length", formatDuration(t.duration_seconds)], ["Release date", t.release_date], ["Genre", t.genre], ["Language", t.language], ["Other artists", d.people.filter((p) => p.track_id === t.id).map((p) => `${nameOf(p.artist_id)} (${p.role})`).join(", ")], ["Credits", t.credits], ["Copyright line", t.copyright_line], ["Blocked countries", t.blocked_countries.map(countryName).join(", ") || "None"]]} />
            {playing?.id === t.id ? <audio src={playing.url} controls autoPlay className="h-11 w-full max-w-lg" onPlay={(e) => pauseOtherMedia(e.currentTarget)} /> : <Button variant="outline" className="h-11" aria-label={`Listen to ${t.title}`} onClick={() => void listen(t.id)}>Listen</Button>}
            {t.suggested_free && <p>The artist suggests making this song free. It stays Premium unless you change it under Songs.</p>}
            {t.rights_confirmed_at ? <p className="text-muted-foreground">Rights confirmed</p> : <label className="flex min-h-11 items-center gap-3"><Checkbox checked={!!rights[t.id]} onCheckedChange={(on) => setRights({ ...rights, [t.id]: on === true })} />I confirm Lettflix may stream this song</label>}</div>))}
        {d.albums.map((a) => card(a.id, "Album", a.title, `${nameOf(a.primary_artist_id)}. Approve its songs first.`, actions(a.title, () => supabase.from("music_albums").update({ status: "approved" }).eq("id", a.id), (r) => supabase.from("music_albums").update({ status: "rejected", rejection_reason: r }).eq("id", a.id)), <div className="space-y-3">{a.cover_url ? <img src={a.cover_url} alt="" className="size-28 rounded-md object-cover" /> : <p>No cover yet</p>}<Details rows={[["Type", a.album_type === "ep" ? "EP" : a.album_type === "single" ? "Single" : "Album"], ["Release date", a.release_date], ["Copyright line", a.copyright_line], ["Description", a.description]]} /></div>))}
        {d.lyrics.map((l) => card(`l${l.track_id}`, "Lyrics", l.music_tracks?.title ?? "Song", nameOf(l.music_tracks?.primary_artist_id ?? ""), actions(`lyrics for ${l.music_tracks?.title}`, () => supabase.from("music_lyrics").update({ status: "approved" }).eq("track_id", l.track_id), (r) => supabase.from("music_lyrics").update({ status: "rejected", rejection_reason: r }).eq("track_id", l.track_id)),
          <div className="max-h-60 overflow-y-auto whitespace-pre-line rounded-md bg-elevated/50 p-3">{l.synced_lines ? show("synced_lines", l.synced_lines) : l.plain_text}</div>))}
        {d.revisions.map((r) => { const old = d.current[r.entity_type === "lyrics" ? `lyrics:${r.entity_id}` : r.entity_id] ?? {}; const title = String(d.current[r.entity_id]?.["title"] ?? d.current[r.entity_id]?.["name"] ?? nameOf(r.artist_id));
          return card(r.id, r.entity_type === "takedown" ? "Takedown request" : `Change to ${r.entity_type === "track" ? "a song" : r.entity_type === "lyrics" ? "lyrics" : r.entity_type === "album" ? "an album" : "an artist page"}`, title, nameOf(r.artist_id), actions(title, () => supabase.rpc("music_review_revision", { _id: r.id, _approve: true, _reason: "" }), (why) => supabase.rpc("music_review_revision", { _id: r.id, _approve: false, _reason: why })),
            r.entity_type === "takedown" ? <p>Approving removes it from LETT Music. You can restore it later.</p> : <Changes before={named(old)} after={named(r.proposed as Record<string, unknown>)} />); })}
        {d.playlists.map((p) => { const title = p.music_playlists?.title ?? "Playlist"; const list = (all: string[]) => all.map((x, i) => `${i + 1}. ${d.songTitles.get(x) ?? "Unknown song"}`).join("\n"); const proposed = p.proposed as Record<string, unknown>;
          return card(p.id, "Change to a playlist", title, "LETT Music playlist", actions(title, () => supabase.rpc("music_review_playlist_revision", { _id: p.id, _approve: true, _reason: "" }), (why) => supabase.rpc("music_review_playlist_revision", { _id: p.id, _approve: false, _reason: why })),
            <Changes before={{ ...p.music_playlists, songs: list([...(p.music_playlists?.music_playlist_tracks ?? [])].sort((a, b) => a.position - b.position).map((t) => t.track_id)) }} after={{ ...proposed, ...(proposed["songs"] ? { songs: list(songIds(proposed)) } : {}) }} />); })}
        {d.features.map((f) => { const title = f.music_albums?.title ?? f.music_tracks?.title ?? "Release"; return card(f.id, "Homepage request", title, nameOf(f.artist_id), actions(title, () => supabase.rpc("music_review_feature", { _id: f.id, _approve: true, _reason: "" }), (r) => supabase.rpc("music_review_feature", { _id: f.id, _approve: false, _reason: r })), f.message); })}
      </ul>
      {rejecting && <Editor title={`Send back ${rejecting.title}`} description="The person who sent it sees this reason." onClose={() => setRejecting(null)} onSave={() => decide(() => rejecting.run(reason.trim()), "Sent back")}><div className="md:col-span-2"><Labelled label="Reason"><textarea required className={area} value={reason} onChange={(e) => setReason(e.target.value)} /></Labelled></div></Editor>}
    </div>
  );
}
