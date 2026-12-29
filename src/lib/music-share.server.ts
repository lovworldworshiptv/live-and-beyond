import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { MusicShare } from "./music.functions";

export async function visitorMusicShare(kind: "artist" | "album" | "playlist", key: string): Promise<MusicShare> {
  const url = process.env["SUPABASE_URL"], anon = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !anon) return null;
  // The key is not a sign-in token, so it must only travel as the apikey header.
  const visitor = createClient<Database>(url, anon, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => {
    const headers = new Headers(init?.headers);
    if (headers.get("Authorization") === `Bearer ${anon}`) headers.delete("Authorization");
    headers.set("apikey", anon);
    return fetch(input, { ...init, headers });
  } } });
  if (kind === "artist") {
    const { data } = await visitor.from("music_artists").select("name, biography, photo_url").eq("slug", key).maybeSingle();
    return data && { title: data.name, description: data.biography?.slice(0, 155) || `Listen to ${data.name} on LETT Music, included with Lettflix.`, image: data.photo_url };
  }
  if (kind === "album") {
    const { data } = await visitor.from("music_albums").select("title, description, cover_url, primary_artist_id").eq("slug", key).maybeSingle();
    if (!data) return null;
    const { data: artist } = await visitor.from("music_artists").select("name").eq("id", data.primary_artist_id).maybeSingle();
    return { title: artist ? `${data.title} by ${artist.name}` : data.title, description: data.description?.slice(0, 155) || `Listen to ${data.title} on LETT Music, included with Lettflix.`, image: data.cover_url };
  }
  if (!/^[0-9a-f-]{36}$/i.test(key)) return null;
  const { data } = await visitor.from("music_playlists").select("title, description, cover_url").eq("id", key).maybeSingle();
  return data && { title: data.title, description: data.description?.slice(0, 155) || `A Lettflix playlist on LETT Music.`, image: data.cover_url };
}
