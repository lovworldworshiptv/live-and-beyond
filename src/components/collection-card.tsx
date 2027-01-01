import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { MovieArtwork } from "@/components/movie-artwork";
import type { CmsCollection } from "@/lib/cms-catalog";
import africa from "@/assets/collection-africa-rising.webp.asset.json";
import family from "@/assets/collection-faith-and-family.webp.asset.json";
import concerts from "@/assets/collection-live-concerts-2026.webp.asset.json";
import matchday from "@/assets/collection-matchday-central.webp.asset.json";
import founders from "@/assets/collection-founders-and-builders.webp.asset.json";
import encore from "@/assets/collection-the-nightly-encore.webp.asset.json";
import cinema from "@/assets/collection-collection.webp.asset.json";

const artwork: Record<string, string> = {
  "africa-rising": africa.url,
  "faith-and-family": family.url,
  "live-concerts-2026": concerts.url,
  "matchday-central": matchday.url,
  "founders-and-builders": founders.url,
  "the-nightly-encore": encore.url,
  collection: cinema.url,
};

export function CollectionCard({ collection }: { collection: CmsCollection }) {
  const editorialArt = artwork[collection.slug] ?? cinema.url;
  return (
    <Link
      to="/collections/$collectionId"
      params={{ collectionId: collection.slug }}
      className="collection-card"
      aria-label={`Explore ${collection.name}`}
    >
      <div className="collection-card-copy">
        <h3>{collection.name}</h3>
        {collection.description && <p>{collection.description}</p>}
      </div>
      <div className="collection-card-art" aria-hidden="true">
        <MovieArtwork
          src={collection.coverUrl || editorialArt}
          fallbackSrc={editorialArt}
          alt=""
          loading="lazy"
          width={660}
          height={880}
        />
      </div>
      <span className="collection-card-arrow" aria-hidden="true"><ArrowUpRight /></span>
    </Link>
  );
}