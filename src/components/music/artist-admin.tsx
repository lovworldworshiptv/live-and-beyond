import { useState } from "react";
import { getRouteApi, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { BrandLoader } from "@/components/brand-loader";
import { FilterChip, LoadFailed, StateMessage } from "@/components/page-parts";
import { Button } from "@/components/ui/button";
import { AlbumsPanel } from "@/components/admin/music/albums-panel";
import { SongsPanel } from "@/components/admin/music/songs-panel";
import { MusicNumbers } from "@/components/admin/music/numbers";
import { area, ArtistModeContext, attempt, changedFields, field, Group, Labelled, MusicImage, musicMeta, Nothing, Panel, proposeChange, StatusBadge, type Album, type Artist } from "@/components/admin/music/shared";
import { useArtistMembership } from "./artist-application";

const route = getRouteApi("/music/artist-admin");
const TABS = [["overview", "Overview"], ["profile", "Profile"], ["albums", "Albums"], ["songs", "Songs"], ["numbers", "Numbers"], ["promotion", "Promotion"], ["team", "Team"], ["earnings", "Earnings"]] as const;

export function ArtistAdmin() {
  const { user, loading } = useAuth();
  const membership = useArtistMembership();
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const artist = membership.data?.member?.music_artists as Artist | undefined;
  const work = useQuery({ queryKey: ["admin-music", "own", artist?.id], meta: musicMeta, enabled: !!artist, queryFn: async () => {
    const [artists, albums, tracks, revisions, lyrics, requests] = await Promise.all([
      supabase.from("music_artists").select("*").order("name").limit(1000), supabase.from("music_albums").select("*").eq("primary_artist_id", artist!.id).is("deleted_at", null).order("created_at", { ascending: false }),
      supabase.from("music_tracks").select("id, title, status, rejection_reason").eq("primary_artist_id", artist!.id).is("deleted_at", null).order("title").limit(1000), supabase.from("music_revisions").select("id, entity_type, status, rejection_reason, created_at").eq("artist_id", artist!.id).order("created_at", { ascending: false }).limit(20),
      supabase.from("music_lyrics").select("track_id, status, rejection_reason, music_tracks!inner(title, primary_artist_id)").eq("music_tracks.primary_artist_id", artist!.id).in("status", ["submitted", "rejected"]).limit(1000),
      supabase.from("music_feature_requests").select("id, music_albums(title), music_tracks(title)").eq("artist_id", artist!.id).eq("status", "submitted").order("created_at"),
    ]);
    for (const r of [artists, albums, tracks, revisions, lyrics, requests]) if (r.error) throw new Error(r.error.message);
    return { artists: artists.data ?? [], albums: albums.data ?? [], tracks: tracks.data ?? [], revisions: revisions.data ?? [], lyrics: (lyrics.data ?? []).map((l) => ({ id: `lyrics-${l.track_id}`, title: `Lyrics for ${l.music_tracks.title}`, status: l.status, rejection_reason: l.rejection_reason })), requests: requests.data ?? [] };
  } });
  if (loading || (user && membership.isPending)) return <BrandLoader variant="section" label="Loading your dashboard" />;
  if (!user) return <StateMessage title="Artist dashboard" description="Sign in to manage your music." action={<Button asChild className="h-11"><Link to="/auth" search={{ redirect: "/music/artist-admin" }}>Sign in</Link></Button>} />;
  if (membership.isError || work.isError) return <LoadFailed what="Your dashboard" />;
  if (!artist) return <StateMessage title="You don't manage an artist page yet" description="Apply first. Once approved, your dashboard opens here." action={<Button asChild className="h-11"><Link to="/music/join">Apply as an artist</Link></Button>} />;
  if (!work.data) return <BrandLoader variant="section" label="Loading your dashboard" />;
  const role = membership.data!.member!.role;
  const canEdit = role === "admin" || role === "editor";
  // A viewer sees numbers and nothing else; the database refuses the rest too.
  const tabs = TABS.filter(([key]) => (key === "numbers" ? true : key === "team" || key === "earnings" ? role === "admin" : canEdit));
  const tab = tabs.find(([key]) => key === search.tab)?.[0] ?? tabs[0]?.[0] ?? "numbers";
  const { artists, albums, tracks, revisions, lyrics, requests } = work.data;
  const waiting = [...tracks, ...albums, ...lyrics].filter((x) => x.status === "submitted");
  const returned = [...tracks, ...albums, ...lyrics].filter((x) => x.status === "rejected");
  return (
    <ArtistModeContext.Provider value={{ artistId: artist.id, canEdit }}>
      <div className="flex flex-wrap items-center gap-3"><h1 className="type-display">{artist.name}</h1><StatusBadge status={artist.is_published ? "approved" : "hidden"} /></div>
      <div role="group" aria-label="Dashboard sections" className="scrollbar-none -mx-[var(--page-pad)] my-5 flex gap-2 overflow-x-auto px-[var(--page-pad)]">{tabs.map(([key, label]) => <FilterChip key={key} selected={tab === key} onClick={() => void navigate({ to: ".", search: { tab: key } })}>{label}</FilterChip>)}</div>
      {tab === "overview" && <div className="space-y-8">
        {returned.length > 0 && <section><h2 className="type-section mb-3">Sent back</h2><Panel>{returned.map((x) => <li key={x.id} className="border-b border-border/60 py-3 last:border-0"><p className="font-medium">{x.title}</p><p className="text-sm text-secondary-foreground">Reason: {x.rejection_reason}</p></li>)}</Panel></section>}
        <section><h2 className="type-section mb-3">Waiting for Lettflix</h2>{waiting.length || requests.length || revisions.some((r) => r.status === "submitted") ? <Panel>{[...waiting.map((x) => [x.id, x.title]), ...requests.map((r) => [r.id, `Homepage request for ${r.music_albums?.title ?? r.music_tracks?.title ?? "a release"}`]), ...revisions.filter((r) => r.status === "submitted").map((r) => [r.id, `Change to ${r.entity_type === "track" ? "a song" : r.entity_type === "artist" ? "your profile" : r.entity_type}`])].map(([id, title]) => <li key={id} className="flex min-h-12 items-center border-b border-border/60 last:border-0">{title}</li>)}</Panel> : <Nothing>Nothing is waiting.</Nothing>}</section>
        {revisions.some((r) => r.status === "rejected") && <section><h2 className="type-section mb-3">Changes sent back</h2><Panel>{revisions.filter((r) => r.status === "rejected").slice(0, 5).map((r) => <li key={r.id} className="border-b border-border/60 py-3 text-sm last:border-0">{new Date(r.created_at).toLocaleDateString()}: {r.rejection_reason}</li>)}</Panel></section>}
        <section><h2 className="type-section mb-3">Your numbers</h2><MusicNumbers artistId={artist.id} /></section>
      </div>}
      {tab === "profile" && canEdit && <Profile artist={artist} tracks={tracks} />}
      {tab === "albums" && <AlbumsPanel artists={artists} albums={albums as Album[]} />}
      {tab === "songs" && <SongsPanel artists={artists} albums={albums as Album[]} />}
      {tab === "numbers" && <MusicNumbers artistId={artist.id} />}
      {tab === "promotion" && canEdit && <Promotion artistId={artist.id} albums={albums} tracks={tracks} />}
      {tab === "team" && role === "admin" && <Team artistId={artist.id} />}
      {tab === "earnings" && role === "admin" && <Earnings artistId={artist.id} />}
    </ArtistModeContext.Provider>
  );
}

function Profile({ artist, tracks }: { artist: Artist; tracks: { id: string; title: string; status: string }[] }) {
  const client = useQueryClient();
  const [d, setD] = useState({ photo_url: artist.photo_url, banner_url: artist.banner_url, biography: artist.biography, social_links: (artist.social_links ?? {}) as Record<string, string>, pinned_track_id: artist.pinned_track_id });
  const [busy, setBusy] = useState(false);
  const [uploads, setUploads] = useState(0);
  // A picture can finish after more words are typed, so it must add to the latest form, not replace it.
  const uploading = (on: boolean) => setUploads((n) => n + (on ? 1 : -1));
  return (
    <form className="grid max-w-3xl gap-5 md:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); const proposed = changedFields(artist, { ...d, biography: d.biography?.trim() || null, social_links: Object.fromEntries(Object.entries(d.social_links).filter(([, v]) => v.trim())) }); if (!Object.keys(proposed).length) { toast.error("Nothing has changed."); return; } setBusy(true); if (await attempt(() => proposeChange(artist.id, "artist", artist.id, proposed), "Profile sent for approval")) await client.invalidateQueries({ queryKey: ["admin-music"] }); setBusy(false); }}>
      <p className="text-sm text-secondary-foreground md:col-span-2">Lettflix checks profile changes before listeners see them.</p>
      <Group label="Photo"><MusicImage onUploadingChange={uploading} label="Photo" value={d.photo_url} onChange={(photo_url) => setD((now) => ({ ...now, photo_url }))} /></Group>
      <Group label="Banner"><MusicImage onUploadingChange={uploading} label="Banner" previewAspect="video" value={d.banner_url} onChange={(banner_url) => setD((now) => ({ ...now, banner_url }))} /></Group>
      <div className="md:col-span-2"><Labelled label="Biography"><textarea maxLength={5000} className={`${area} min-h-40`} value={d.biography ?? ""} onChange={(e) => setD({ ...d, biography: e.target.value })} /></Labelled></div>
      {["website", "instagram", "youtube", "facebook", "tiktok", "x"].map((k) => <Labelled key={k} label={k[0]!.toUpperCase() + k.slice(1)}><input type="url" placeholder="https://" className={field} value={d.social_links[k] ?? ""} onChange={(e) => setD({ ...d, social_links: { ...d.social_links, [k]: e.target.value } })} /></Labelled>)}
      <div className="md:col-span-2"><Labelled label="Pinned song"><select className={field} value={d.pinned_track_id ?? ""} onChange={(e) => setD({ ...d, pinned_track_id: e.target.value || null })}><option value="">None</option>{tracks.filter((t) => t.status === "approved").map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select></Labelled></div>
      <Button className="h-11 md:justify-self-start" disabled={busy || uploads > 0}>{uploads > 0 ? "Uploading picture" : "Send for approval"}</Button>
    </form>
  );
}
function Promotion({ artistId, albums, tracks }: { artistId: string; albums: { id: string; title: string; status: string }[]; tracks: { id: string; title: string; status: string }[] }) {
  const { user } = useAuth();
  const client = useQueryClient();
  const [item, setItem] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const requests = useQuery({ queryKey: ["admin-music", "own-requests", artistId], meta: musicMeta, queryFn: async () => { const { data, error } = await supabase.from("music_feature_requests").select("*").eq("artist_id", artistId).order("created_at", { ascending: false }).limit(20); if (error) throw new Error(error.message); return data; } });
  const options = [...albums.map((a) => ({ ...a, key: `album:${a.id}` })), ...tracks.map((t) => ({ ...t, key: `track:${t.id}` }))].filter((x) => x.status === "approved");
  const title = (id: string | null) => [...albums, ...tracks].find((x) => x.id === id)?.title ?? "Release";
  return (
    <div className="max-w-2xl space-y-8"><form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); const [kind, id] = item.split(":"); setBusy(true); if (await attempt(() => supabase.from("music_feature_requests").insert({ artist_id: artistId, album_id: kind === "album" ? id! : null, track_id: kind === "track" ? id! : null, message: message.trim() || null, requested_by: user!.id }), "Request sent")) { setItem(""); setMessage(""); await client.invalidateQueries({ queryKey: ["admin-music", "own-requests"] }); } setBusy(false); }}>
      <p className="text-sm text-secondary-foreground">Ask Lettflix to feature a published release on the music home page.</p>
      <Labelled label="Release"><select required className={field} value={item} onChange={(e) => setItem(e.target.value)}><option value="">Choose a release</option>{options.map((o) => <option key={o.key} value={o.key}>{o.title}</option>)}</select></Labelled>
      <Labelled label="Why now? (optional)"><textarea maxLength={500} className={area} value={message} onChange={(e) => setMessage(e.target.value)} /></Labelled><Button className="h-11" disabled={busy || !item}>Send request</Button></form>
      {requests.data && requests.data.length > 0 && <Panel>{requests.data.map((r) => <li key={r.id} className="flex min-h-14 items-center justify-between gap-3 border-b border-border/60 last:border-0"><span className="min-w-0"><span className="block truncate">{title(r.album_id ?? r.track_id)}</span>{r.rejection_reason && <span className="block text-xs text-muted-foreground">Reason: {r.rejection_reason}</span>}</span><StatusBadge status={r.status} /></li>)}</Panel>}</div>
  );
}
export function Team({ artistId }: { artistId: string }) {
  const { user } = useAuth();
  const client = useQueryClient();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("editor");
  const team = useQuery({ queryKey: ["admin-music", "team", artistId], meta: musicMeta, queryFn: async () => { const { data, error } = await supabase.rpc("music_team", { _artist_id: artistId }); if (error) throw new Error(error.message); return data; } });
  const set = async (who: string, to: string, done: string) => { const ok = await attempt(() => supabase.rpc("music_set_team_member", { _artist_id: artistId, _email: who, _role: to }), done); await client.invalidateQueries({ queryKey: ["admin-music", "team", artistId] }); return ok; };
  const invites = useQuery({ queryKey: ["admin-music", "team", artistId, "invites"], meta: musicMeta, queryFn: async () => { const { data, error } = await supabase.rpc("music_pending_invites", { _artist_id: artistId }); if (error) throw new Error(error.message); return data; } });
  const refresh = () => client.invalidateQueries({ queryKey: ["admin-music", "team", artistId] });
  const roles = [["admin", "Admin: everything"], ["editor", "Editor: profile and music"], ["viewer", "Viewer: numbers only"]] as const;
  return (
    <div className="max-w-2xl space-y-6"><form className="flex flex-wrap items-end gap-3" onSubmit={async (e) => { e.preventDefault(); if (await attempt(() => supabase.rpc("music_invite_team", { _artist_id: artistId, _email: email, _role: role }), "Invitation saved")) { setEmail(""); await refresh(); } }}>
      <div className="min-w-0 flex-1 basis-56"><Labelled label="Email"><input type="email" required className={field} value={email} onChange={(e) => setEmail(e.target.value)} /></Labelled></div><div className="flex-1 basis-48"><Labelled label="Can do"><select className={field} value={role} onChange={(e) => setRole(e.target.value)}>{roles.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Labelled></div><Button className="h-11">Invite</Button>
      <p className="basis-full text-sm text-muted-foreground">They join only after accepting. No email is sent, so ask them to sign in to Lettflix with this address and open lettflix.com/music/join within 14 days.</p></form>
      {team.isError ? <p>The team didn't load. Try again later.</p> : team.data?.length ? <Panel>{team.data.map((m) => <li key={m.user_id} className="flex flex-wrap items-center gap-2 border-b border-border/60 py-2 last:border-0"><span className="min-w-0 flex-1 basis-48 truncate text-sm">{m.email}{m.user_id === user?.id && " (you)"}</span><select aria-label={`Role for ${m.email}`} className={`${field} w-40`} value={m.role} onChange={(e) => void set(m.email, e.target.value, "Role changed")}>{roles.map(([k]) => <option key={k} value={k}>{k[0]!.toUpperCase() + k.slice(1)}</option>)}</select><Button variant="ghost" className="h-11" aria-label={`Remove ${m.email}`} onClick={() => void set(m.email, "remove", "Removed from the team")}>Remove</Button></li>)}</Panel> : team.data && <Nothing>No one manages this page yet.</Nothing>}
      {invites.isError ? <p>The invitations didn't load. Try again later.</p> : !!invites.data?.length && <section><h3 className="mb-3 font-semibold">Not accepted yet</h3><Panel>{invites.data.map((i) => <li key={i.id} className="flex flex-wrap items-center gap-2 border-b border-border/60 py-2 last:border-0"><span className="min-w-0 flex-1 basis-48 truncate text-sm">{i.email}<span className="block text-xs text-muted-foreground">{i.role[0]!.toUpperCase() + i.role.slice(1)} · ends {new Date(i.expires_at).toLocaleDateString()}</span></span><Button variant="ghost" className="h-11" aria-label={`Cancel invitation for ${i.email}`} onClick={() => void attempt(() => supabase.rpc("music_cancel_invite", { _id: i.id }), "Invitation cancelled").then(refresh)}>Cancel</Button></li>)}</Panel></section>}</div>
  );
}
function Earnings({ artistId }: { artistId: string }) {
  const q = useQuery({ queryKey: ["admin-music", "earnings", artistId], meta: musicMeta, queryFn: async () => { const { data, error } = await supabase.from("music_royalty_statements").select("*").eq("artist_id", artistId).neq("status", "draft").order("period_start", { ascending: false }); if (error) throw new Error(error.message); return data; } });
  if (q.isError) return <LoadFailed what="Your earnings" />;
  if (!q.data?.length) return <Nothing>No statements yet. Statements begin once Lettflix subscriptions are live.</Nothing>;
  return <Panel>{q.data.map((s) => <li key={s.id} className="flex min-h-16 items-center justify-between gap-3 border-b border-border/60 last:border-0"><span>{s.period_start} to {s.period_end}<span className="block text-xs text-muted-foreground">{s.plays.toLocaleString()} plays</span></span><span className="text-right font-medium">{(s.amount_minor / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })} {s.currency}<span className="block text-xs font-normal text-muted-foreground">{s.status === "paid" ? `Paid ${s.paid_at ? new Date(s.paid_at).toLocaleDateString() : ""}` : "Approved"}</span></span></li>)}</Panel>;
}
