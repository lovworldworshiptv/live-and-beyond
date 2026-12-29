import { useDeferredValue, useEffect, useState } from "react";
import { pageHead } from "@/lib/music-head";
import { createFileRoute, useLocation } from "@tanstack/react-router";
import { searchMusic, songsByIds, useLyricsSearch, type MusicCatalog } from "@/lib/music-catalog";
import { FilterChip, SearchField, StateMessage } from "@/components/page-parts";
import { AlbumTile, ArtistTile, PlaylistTile, Shelf, WithMusic } from "@/components/music/music-shell";
import { SongList } from "@/components/music/song-list";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/music/search")({
  validateSearch: (s: Record<string, unknown>): { q?: string } => (typeof s["q"] === "string" && s["q"] ? { q: s["q"] } : {}),
  head: () => pageHead("Discover — LETT Music", "Find gospel songs, artists, albums and playlists on LETT Music."),
  component: () => <WithMusic>{(catalog) => <SearchPage catalog={catalog} />}</WithMusic>,
});
const KEY = "lettflix.music-searches";
const readRecent = (): string[] => { try { const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 8) : []; } catch { return []; } };

function SearchPage({ catalog }: { catalog: MusicCatalog }) {
  const { q } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [text, setText] = useState(q ?? "");
  const [recent, setRecent] = useState<string[]>([]);
  const term = useDeferredValue(text.trim());
  const [all, setAll] = useState(false);
  const wantsFocus = useLocation({ select: (l) => l.hash === "find" });
  useEffect(() => setRecent(readRecent()), []);
  useEffect(() => { if (wantsFocus) document.getElementById("music-search")?.focus(); }, [wantsFocus]);
  useEffect(() => setAll(false), [term]);
  useEffect(() => {
    const t = setTimeout(() => {
      void navigate({ to: ".", search: term ? { q: term } : {}, replace: true });
      if (term.length > 2) setRecent((r) => { const next = [term, ...r.filter((x) => !term.toLowerCase().startsWith(x.toLowerCase()) && x !== term)].slice(0, 8); try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* optional */ } return next; });
    }, 700);
    return () => clearTimeout(t);
  }, [navigate, term]);
  const found = searchMusic(catalog, term);
  // `q` follows the typing after a short pause, so the database is asked once per search.
  const lyrics = useLyricsSearch(q ?? "");
  const lines = new Map((term && q === term ? lyrics.data ?? [] : []).map((l) => [l.id, l.line]));
  const sung = songsByIds(catalog, [...lines.keys()]);
  const looking = !!term && term.length > 2 && (q !== term || lyrics.isFetching);
  const count = found.songs.length + found.artists.length + found.albums.length + found.playlists.length + sung.length;
  return (
    <>
      <h1 className="type-display">Discover</h1>
      <SearchField id="music-search" className="mt-5 max-w-2xl" label="Songs, artists, albums, playlists, lyrics" value={text} onChange={setText} />
      <p role="status" className="sr-only">{term ? `${count} results` : ""}</p>
      {!term ? recent.length > 0 && <section className="mt-8"><div className="flex items-center justify-between"><h2 className="type-section">Recent searches</h2><Button variant="ghost" className="h-11" onClick={() => { setRecent([]); try { localStorage.removeItem(KEY); } catch { /* optional */ } }}>Clear</Button></div><div className="mt-2 flex flex-wrap gap-2">{recent.map((r) => <FilterChip key={r} selected={false} onClick={() => setText(r)}>{r}</FilterChip>)}</div></section>
        : !count ? looking ? <p className="mt-8 text-muted-foreground">Searching…</p> : <StateMessage title={`Nothing found for “${term}”`} description="Check the spelling, or try a song, artist, album, playlist or a line from the lyrics." /> : <>
          {found.top && <section className="mt-8"><h2 className="type-section mb-3">Top result</h2>{"song" in found.top && found.top.song ? <SongList label="Top result" songs={[found.top.song]} source="search" /> : <div className="w-40">{"artist" in found.top && found.top.artist ? <ArtistTile artist={found.top.artist} /> : "album" in found.top && found.top.album ? <AlbumTile album={found.top.album} catalog={catalog} /> : "playlist" in found.top && found.top.playlist ? <PlaylistTile playlist={found.top.playlist} catalog={catalog} /> : null}</div>}</section>}
          {found.songs.length > 0 && <section className="mt-8"><h2 className="type-section mb-2">Songs</h2><SongList label="Songs" songs={all ? found.songs : found.songs.slice(0, 20)} source="search" />{!all && found.songs.length > 20 && <Button variant="outline" className="mt-3 h-11" onClick={() => setAll(true)}>Show all {found.songs.length} songs</Button>}</section>}
          {found.artists.length > 0 && <Shelf title="Artists">{found.artists.map((a) => <ArtistTile key={a.id} artist={a} />)}</Shelf>}
          {found.albums.length > 0 && <Shelf title="Albums">{found.albums.map((a) => <AlbumTile key={a.id} album={a} catalog={catalog} />)}</Shelf>}
          {found.playlists.length > 0 && <Shelf title="Playlists">{found.playlists.map((p) => <PlaylistTile key={p.id} playlist={p} catalog={catalog} />)}</Shelf>}
          {sung.length > 0 && <section className="mt-10"><h2 className="type-section mb-2">Found in lyrics</h2>{sung.map((s) => <div key={s.id}><SongList label={`${s.title}, found in lyrics`} songs={[s]} source="search" /><p className="-mt-1 truncate pb-2 pl-[3.75rem] text-sm text-secondary-foreground">“{lines.get(s.id)}”</p></div>)}</section>}
        </>}
    </>
  );
}
