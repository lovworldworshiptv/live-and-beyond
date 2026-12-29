import { createFileRoute } from "@tanstack/react-router";
import { newestSongs, type MusicCatalog } from "@/lib/music-catalog";
import { FilterChip, StateMessage } from "@/components/page-parts";
import { AlbumTile, Shelf, WithMusic } from "@/components/music/music-shell";
import { SongList } from "@/components/music/song-list";

export const Route = createFileRoute("/music/new")({
  validateSearch: (s: Record<string, unknown>): { genre?: string; language?: string } => ({ ...(typeof s["genre"] === "string" ? { genre: s["genre"] } : {}), ...(typeof s["language"] === "string" ? { language: s["language"] } : {}) }),
  head: () => ({ meta: [{ title: "New songs — LETT Music" }, { name: "description", content: "The newest gospel releases on LETT Music, by genre and language." }, { property: "og:title", content: "New songs — LETT Music" }] }),
  component: () => <WithMusic>{(catalog) => <NewPage catalog={catalog} />}</WithMusic>,
});

function NewPage({ catalog }: { catalog: MusicCatalog }) {
  const { genre, language } = Route.useSearch();
  const navigate = Route.useNavigate();
  const values = (key: "genre" | "language") => [...new Set(catalog.songs.flatMap((s) => s[key] ?? []))].sort();
  const songs = newestSongs(catalog).filter((s) => (!genre || s.genre === genre) && (!language || s.language === language));
  const chips = (key: "genre" | "language", active: string | undefined) => values(key).length > 1 && (
    <div role="group" aria-label={key === "genre" ? "Genre" : "Language"} className="scrollbar-none -mx-[var(--page-pad)] flex gap-2 overflow-x-auto px-[var(--page-pad)]">
      <FilterChip selected={!active} onClick={() => void navigate({ to: ".", search: (p) => ({ ...p, [key]: undefined }) })}>All {key}s</FilterChip>
      {values(key).map((v) => <FilterChip key={v} selected={active === v} onClick={() => void navigate({ to: ".", search: (p) => ({ ...p, [key]: v }) })}>{v}</FilterChip>)}
    </div>);
  return (
    <>
      <h1 className="type-display">New</h1>
      <div className="mt-5 space-y-2">{chips("genre", genre)}{chips("language", language)}</div>
      {!genre && !language && catalog.albums.length > 0 && <Shelf title="Releases">{catalog.albums.slice(0, 20).map((a) => <AlbumTile key={a.id} album={a} catalog={catalog} />)}</Shelf>}
      {songs.length ? <section className="mt-8"><h2 className="type-section mb-2">Songs</h2><SongList label="New songs" songs={songs} source="other" /></section> : <StateMessage title={genre || language ? "No songs match" : "Nothing new yet"} description={genre || language ? "Try another genre or language." : "New songs appear here as soon as they are out."} />}
    </>
  );
}
