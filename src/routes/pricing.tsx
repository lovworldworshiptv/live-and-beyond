import { createFileRoute, Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { GetAppButton } from "@/components/get-app-button";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

const description = "Watch live channels, listen to radio and play on-demand titles on Lettflix for free. Paid plans are not open yet.";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing — Lettflix" },
      { name: "description", content: description },
      { property: "og:title", content: "Pricing — Lettflix" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PricingPage,
});

// Say only what the app does today. Prices, trials and plan limits return when billing is live.
const included = [
  "Live TV channels and radio stations",
  "Movies, series, podcasts and music videos published on Lettflix",
  "The programme guide, and alerts from channels you follow",
  "A watchlist, and playback that continues where you stopped",
  "Up to 7 viewer profiles on a device, including Kids profiles",
];

const faqs = [
  { q: "Do I need to pay to watch?", a: "No. Free channels, radio and on-demand titles cost nothing. You need an account to save titles and follow channels." },
  { q: "When will paid plans open?", a: "We haven't set a date. The price and everything a plan includes will be on this page before anyone can subscribe." },
  { q: "Are some events sold separately?", a: "Yes, a channel can sell tickets to a live event. The event page shows the price before you pay." },
  { q: "Where can I watch?", a: "In a web browser on a phone, tablet or computer, or in the Lettflix Android app." },
];

function PricingPage() {
  const { user } = useAuth();
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main>
        <section className="page-shell page-top pb-8">
          <h1 className="type-display max-w-3xl">Lettflix is free to watch today</h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-secondary-foreground">Create an account and start with live channels, radio and on-demand titles. Paid plans are not open yet.</p>
        </section>

        <section className="page-shell grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="rounded-lg bg-elevated p-6 sm:p-8">
            <h2 className="type-section">Free</h2>
            <p className="mt-3 font-display text-4xl font-bold">$0</p>
            <ul className="mt-6 space-y-3">
              {included.map((line) => <li key={line} className="flex items-start gap-3 text-base text-secondary-foreground"><Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-muted-foreground" />{line}</li>)}
            </ul>
            <div className="mt-7 flex flex-wrap gap-3">
              {user ? <Button asChild className="h-11 px-6"><Link to="/channels">Watch live channels</Link></Button> : <Button asChild className="h-11 px-6"><Link to="/auth" search={{ mode: "signup" as const }}>Create a free account</Link></Button>}
              <GetAppButton />
            </div>
          </div>
          <div className="rounded-lg bg-surface p-6 sm:p-8">
            <h2 className="type-section">Paid plan</h2>
            <p className="mt-3 text-lg font-semibold">Not open yet</p>
            <p className="mt-3 text-base leading-relaxed text-secondary-foreground">We'll publish the price and what it includes here before anyone can subscribe. Until then, Lettflix won't charge you a subscription.</p>
            <p className="mt-4 text-base leading-relaxed text-secondary-foreground">Some live events are sold separately. You'll see the price on the event page before you pay.</p>
          </div>
        </section>

        <section className="page-shell section-gap">
          <h2 className="type-section mb-5">Common questions</h2>
          <div className="grid gap-x-12 gap-y-7 md:grid-cols-2">
            {faqs.map((f) => <div key={f.q} className="max-w-prose"><h3 className="font-sans text-base font-semibold">{f.q}</h3><p className="mt-1.5 text-base leading-relaxed text-secondary-foreground">{f.a}</p></div>)}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
