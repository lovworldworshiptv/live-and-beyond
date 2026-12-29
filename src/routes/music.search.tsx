import { useDeferredValue, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { searchMusic, type MusicCatalog } from "@/lib/music-catalog";
import { FilterChip, SearchField, StateMessage } from "@/components/page-parts";
import { AlbumTile, ArtistTile, PlaylistTile, Shelf, WithMusic } from "@/components/music/music-shell";
import { SongList } from "@/components/music/song-list";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/music/search")({
  validateSearch: (s: Record<string, unknown>): { q?: string } => (typeof s["q"] === "string" && s["q"] ? { q: s["q"] } : {}),
  head: () => ({ meta: [{ title: "Search songs — LETT Music" }, { name: "description", content: "Find gospel songs, artists, albums and playlists on LETT Music." }, { property: "og:title", content: "Search songs — LETT Music" }] }),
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
  useEffect(() => setRecent(readRecent()), []);
  useEffect(() => {
    const t = setTimeout(() => {
      void navigate({ to: ".", search: term ? { q: term } : {}, replace: true });
      if (term.length > 2) setRecent((r) => { const next = [term, ...r.filter((x) => !term.toLowerCase().startsWith(x.toLowerCase()) && x !== term)].slice(0, 8); try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* optional */ } return next; });
    }, 700);
    return () => clearTimeout(t);
  }, [navigate, term]);
  const found = searchMusic(catalog, term);
  const count = found.songs.length + found.artists.length + found.albums.length + found.playlists.length;
  return (
    <>
      <h1 className="type-display">Search</h1>
      <SearchField className="mt-5 max-w-2xl" label="Songs, artists, albums" value={text} onChange={setText} />
      <p role="status" className="sr-only">{term ? `${count} results` : ""}</p>
      {!term ? recent.length > 0 && <section className="mt-8"><div className="flex items-center justify-between"><h2 className="type-section">Recent searches</h2><Button variant="ghost" className="h-11" onClick={() => { setRecent([]); try { localStorage.removeItem(KEY); } catch { /* optional */ } }}>Clear</Button></div><div className="mt-2 flex flex-wrap gap-2">{recent.map((r) => <FilterChip key={r} selected={false} onClick={() => setText(r)}>{r}</FilterChip>)}</div></section>
        : !count ? <StateMessage title={`Nothing found for “${term}”`} description="Check the spelling, or search for an artist." /> : <>
          {found.top && <section className="mt-8"><h2 className="type-section mb-3">Top result</h2>{"song" in found.top && found.top.song ? <SongList label="Top result" songs={[found.top.song]} source="search" /> : <div className="w-40">{"artist" in found.top && found.top.artist ? <ArtistTile artist={found.top.artist} /> : "album" in found.top && found.top.album ? <AlbumTile album={found.top.album} catalog={catalog} /> : null}</div>}</section>}
          {found.songs.length > 0 && <section className="mt-8"><h2 className="type-section mb-2">Songs</h2><SongList label="Songs" songs={found.songs.slice(0, 20)} source="search" /></section>}
          {found.artists.length > 0 && <Shelf title="Artists">{found.artists.map((a) => <ArtistTile key={a.id} artist={a} />)}</Shelf>}
          {found.albums.length > 0 && <Shelf title="Albums">{found.albums.map((a) => <AlbumTile key={a.id} album={a} catalog={catalog} />)}</Shelf>}
          {found.playlists.length > 0 && <Shelf title="Playlists">{found.playlists.map((p) => <PlaylistTile key={p.id} playlist={p} catalog={catalog} />)}</Shelf>}
        </>}
    </>
  );
}
