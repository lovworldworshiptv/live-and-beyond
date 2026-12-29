import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { buildCatalog, readRawMusic, songArtists } from "./music-catalog";
import { blockedIn } from "./music-access";
import { musicHomeSections, musicPromoSlides, readMusicHome } from "./music-home";
import { musicAccessFor } from "./music.server";

export type TvListener = { db: SupabaseClient<Database>; userId: string };

/** The TV app signs in with the same accounts but calls plain web addresses, so its token is checked here. */
export async function tvListener(request: Request): Promise<TvListener | null> {
  const token = /^Bearer (\S+\.\S+\.\S+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  const url = process.env["SUPABASE_URL"], key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!token || !url || !key) return null;
  const db = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data, error } = await db.auth.getClaims(token);
  return error || !data?.claims.sub ? null : { db, userId: data.claims.sub };
}

/** Everything the TV shows for LETT Music, built by the website's own rules so the two cannot disagree. */
export async function tvMusic({ db, userId }: TvListener, country: string, kids: boolean) {
  const [flags, staff] = await Promise.all([
    db.from("cms_settings").select("value").eq("key", "features").maybeSingle(),
    db.rpc("is_staff", { _user_id: userId, _area: "music", _editors: true }),
  ]);
  if (flags.error || staff.error) throw new Error((flags.error ?? staff.error)?.message);
  const live = (flags.data?.value as { music?: boolean } | null)?.music === true;
  if (!live && staff.data !== true) return { open: false as const };
  const today = new Date().toISOString().slice(0, 10);
  const [raw, home, plays, library, follows, access] = await Promise.all([
    readRawMusic(db),
    db.from("cms_settings").select("value").eq("key", "musicHome").maybeSingle(),
    db.from("music_plays").select("track_id").eq("user_id", userId).order("created_at", { ascending: false }).limit(200),
    db.from("music_library").select("track_id, album_id, playlist_id").eq("user_id", userId).order("created_at", { ascending: false }).order("id").limit(1000),
    db.from("music_follows").select("artist_id").eq("user_id", userId).order("created_at", { ascending: false }).limit(1000),
    musicAccessFor(userId, country),
  ]);
  const catalog = buildCatalog(raw, today, kids);
  const { rows, slides } = readMusicHome(home.data?.value);
  const shelves = musicHomeSections(catalog, [...new Set((plays.data ?? []).map((p) => p.track_id))], today, userId, true);
  const ids = (list: { id: string }[]) => list.map((x) => x.id);
  const names = new Map(catalog.artists.map((a) => [a.id, a.name]));
  const saved = library.data ?? [];
  return {
    open: true as const, live, fullAccess: access.fullAccess,
    artists: shelves.artists.map((a) => ({ id: a.id, slug: a.slug, name: a.name, photo: a.photo_url, biography: a.biography })),
    albums: shelves.albums.map((a) => ({ id: a.id, title: a.title, by: a.artistIds.flatMap((id) => names.get(id) ?? []).join(", "), artistIds: a.artistIds, cover: a.cover_url, featured: a.is_featured })),
    playlists: shelves.playlists.map((p) => ({ id: p.id, title: p.title, cover: p.cover_url, own: p.owner_user_id === userId, songIds: p.trackIds })),
    songs: catalog.songs.map((s) => ({
      id: s.id, title: s.title, by: songArtists(s), artistId: s.artistId, people: s.people.map((p) => p.id), albumId: s.albumId, album: s.album, cover: s.cover, duration: s.duration,
      genre: s.genre, language: s.language, free: s.free, disc: s.disc, number: s.number, blocked: !access.everywhere && blockedIn(s.blocked, country),
    })),
    shelves: { popular: ids(shelves.popular), recent: ids(shelves.recent), releases: ids(shelves.releases), daily: ids(shelves.daily).slice(0, 30) },
    rows: rows.filter((r) => r.on).map((r) => r.key),
    slides: musicPromoSlides(catalog, slides, live).map(({ kind, ref, title, text, image }) => ({ kind, ref, title, text, image })),
    saved: { tracks: saved.flatMap((s) => s.track_id ?? []), albums: saved.flatMap((s) => s.album_id ?? []), playlists: saved.flatMap((s) => s.playlist_id ?? []), artists: (follows.data ?? []).map((f) => f.artist_id) },
  };
}
