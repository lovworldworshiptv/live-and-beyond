import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, Play } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { TitleCard } from "@/components/title-card";
import { getCollection, titlesInCollection } from "@/lib/collections";
import type { Title } from "@/lib/catalog";

export const Route = createFileRoute("/collections/$collectionId")({
  loader: ({ params }) => {
    const collection = getCollection(params.collectionId);
    if (!collection) throw notFound();
    // Only plain fields: the collection's filter function cannot be sent from the server.
    const { id, name, tagline } = collection;
    return { collection: { id, name, tagline }, titles: titlesInCollection(params.collectionId) };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.collection.name} — Lettflix Collections` },
          { name: "description", content: loaderData.collection.tagline },
          { property: "og:title", content: `${loaderData.collection.name} — Lettflix` },
          { property: "og:description", content: loaderData.collection.tagline },
          { property: "og:type", content: "website" },
          { name: "twitter:card", content: "summary_large_image" },
        ]
      : [],
  }),
  errorComponent: ({ error }) => (
    <div className="min-h-screen grid place-items-center bg-background text-foreground p-8">
      <p className="text-sm text-[color:var(--muted-foreground)]">{error instanceof Error ? error.message : String(error)}</p>
    </div>
  ),
  notFoundComponent: () => (
    <div className="min-h-screen grid place-items-center bg-background text-foreground">
      <div className="text-center">
        <div className="text-sm text-[color:var(--muted-foreground)]">Collection not found.</div>
        <Link to="/movies" className="text-link hover:underline mt-2 inline-block">
          Back to On Demand
        </Link>
      </div>
    </div>
  ),
  component: CollectionPage,
});

function CollectionPage() {
  const { collection, titles } = Route.useLoaderData();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />

      <section className="relative">
        <div className="relative page-shell page-top">
          <Link
            to="/movies"
            className="inline-flex items-center gap-1.5 text-sm text-secondary-foreground hover:text-foreground mb-6"
          >
            <ArrowLeft className="size-4" /> On Demand
          </Link>
          <h1 className="mt-3 type-display max-w-3xl">
            {collection.name}
          </h1>
          <p className="mt-4 text-lg text-secondary-foreground max-w-2xl">{collection.tagline}</p>
          <div className="mt-6 flex items-center gap-3">
            {titles[0] && (
              <Link
                to="/movies/$titleId"
                params={{ titleId: titles[0].id }}
                className="inline-flex items-center gap-2 px-5 h-11 rounded-md bg-foreground text-background font-semibold hover:bg-secondary-foreground transition"
              >
                <Play className="size-[19px] fill-current" strokeWidth={2.5} /> Play Feature
              </Link>
            )}
            <div className="text-sm text-secondary-foreground">{titles.length} titles</div>
          </div>
        </div>
      </section>

      <section className="page-shell mt-10 mb-16">
        {titles.length === 0 ? (
          <div className="text-center py-20 text-[color:var(--muted-foreground)]">
            This collection is being curated. Check back soon.
          </div>
        ) : (
          <div className="grid-poster">
            {titles.map((t: Title) => (
              <TitleCard key={t.id} t={t} />
            ))}
          </div>
        )}
      </section>

      <SiteFooter />
    </div>
  );
}
