import { Link } from "@tanstack/react-router";
import type { MusicArtist } from "@/lib/music-catalog";
import { Art } from "./song-list";

/** The artist's published words, never a generated biography or invented statistics. */
export function ArtistBiography({ artist, onNavigate }: { artist: MusicArtist; onNavigate?: () => void }) {
  const links = Object.entries((artist.social_links ?? {}) as Record<string, string>).filter(([, url]) => /^https?:\/\//i.test(url));
  return (
    <section className="artist-biography" aria-label={`About ${artist.name}`}>
      <div className="flex items-center gap-4">
        <Art src={artist.photo_url} alt={artist.name} round className="size-20" />
        <div className="min-w-0"><h2 className="type-section">About the artist</h2><Link to="/music/artist/$slug" params={{ slug: artist.slug }} onClick={onNavigate} className="mt-1 inline-flex min-h-11 items-center text-brand-gold">{artist.name}</Link></div>
      </div>
      {artist.biography ? <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-secondary-foreground">{artist.biography}</p> : <p className="mt-4 text-sm text-muted-foreground">This artist hasn’t added a biography yet.</p>}
      {links.length > 0 && <ul className="mt-4 flex flex-wrap gap-x-5">{links.map(([label, url]) => <li key={label}><a href={url} target="_blank" rel="noreferrer noopener" className="inline-flex min-h-11 items-center text-sm capitalize text-link">{label}</a></li>)}</ul>}
    </section>
  );
}