import { createFileRoute, Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { GetAppButton } from "@/components/get-app-button";
import { Button } from "@/components/ui/button";
import { PlanPicker } from "@/components/billing/plan-picker";
import { usePlanOffer } from "@/components/billing/premium-gate";
import { premiumParts } from "@/lib/billing";

const description = "What is free on Lettflix, and what one Lettflix plan opens across live TV, on-demand, radio and LETT Music.";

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

// Say only what the app does today. Prices and what is Premium come from Admin, never from this file.
const free = ["Channels, radio stations and titles marked Free", "The programme guide, and alerts from channels you follow", "A watchlist, and playback that continues where you stopped", "Up to 7 viewer profiles on a device, including Kids profiles"];
const closed = [
  { q: "Do I need to pay to watch?", a: "No. Free channels, radio and on-demand titles cost nothing. You need an account to save titles and follow channels." },
  { q: "When will paid plans open?", a: "We haven't set a date. The price and everything a plan includes will be on this page before anyone can subscribe." },
];
const open = [
  { q: "What does one plan open?", a: "Everything marked Premium on Lettflix and in LETT Music. There is no separate music plan." },
  { q: "How do I pay?", a: "With Espees. Send the amount to our wallet, then add your proof of payment. Your plan starts once we've confirmed it." },
  { q: "Does it renew by itself?", a: "No. We remind you 7 days and 1 day before it ends. If you pay early, the new time is added to the end." },
  { q: "What happens when it ends?", a: "Premium closes at that moment. Everything free stays open, and paying again opens Premium as soon as we've confirmed it." },
];
const always = [
  { q: "Are some events sold separately?", a: "Yes, a channel can sell tickets to a live event. The event page shows the price before you pay." },
  { q: "Where can I watch?", a: "In a web browser on a phone, tablet or computer, or in the Lettflix Android app." },
];

function Lines({ items }: { items: string[] }) {
  return <ul className="space-y-3">{items.map((line) => <li key={line} className="flex items-start gap-3 text-base text-secondary-foreground"><Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-muted-foreground" />{line}</li>)}</ul>;
}

function PricingPage() {
  const { user, offer, mine } = usePlanOffer();
  const showPlans = !!offer && (offer.open || offer.preview);
  const parts = offer ? premiumParts(offer.premium) : [];
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main>
        <section className="page-shell page-top pb-8">
          <h1 className="type-display max-w-3xl">{showPlans ? "One plan for all of Lettflix" : "Lettflix is free to watch today"}</h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-secondary-foreground">{showPlans ? "Watch what's free, or open everything Premium on Lettflix and LETT Music with one plan." : "Create an account and start with live channels, radio and on-demand titles. Paid plans are not open yet."}</p>
          {offer?.preview && <p role="status" className="mt-4 max-w-2xl rounded-md bg-surface px-4 py-3 text-sm">Only you can see these plans. Visitors still see that paid plans are not open.</p>}
        </section>

        <section className={`page-shell grid gap-4 ${showPlans ? "lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" : "lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"}`}>
          <div className="rounded-lg bg-elevated p-6 sm:p-8">
            <h2 className="type-section mb-6">Free</h2>
            <Lines items={free} />
            <div className="mt-7 flex flex-wrap gap-3">
              {user ? <Button asChild variant={showPlans ? "secondary" : "default"} className="h-11 px-6"><Link to="/channels">Watch live channels</Link></Button> : <Button asChild variant={showPlans ? "secondary" : "default"} className="h-11 px-6"><Link to="/auth" search={{ mode: "signup" as const }}>Create a free account</Link></Button>}
              <GetAppButton />
            </div>
          </div>
          <div className="rounded-lg bg-surface p-6 sm:p-8">
            {showPlans ? <div className="grid gap-8 md:grid-cols-2">
              <div><h2 className="type-section mb-6">Lettflix plan</h2><Lines items={parts} />{mine?.plan === "paid" && mine.endsAt && <p className="mt-6 text-sm">Your plan runs until {new Date(mine.endsAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}. <Link to="/account" search={{ section: "billing" }} className="font-semibold underline underline-offset-4">See your subscription</Link></p>}{mine?.plan === "staff" && <p className="mt-6 text-sm">Your Lettflix role already opens everything Premium. You don't need a plan.</p>}{mine?.plan === "trial" && mine.endsAt && <p className="mt-6 text-sm">Your free trial is open until {new Date(mine.endsAt).toLocaleString("en-GB", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}.</p>}</div>
              <PlanPicker />
            </div> : <><h2 className="type-section">Paid plan</h2><p className="mt-3 text-lg font-semibold">Not open yet</p><p className="mt-3 text-base leading-relaxed text-secondary-foreground">We'll publish the price and what it includes here before anyone can subscribe. Until then, Lettflix won't charge you a subscription.</p><p className="mt-4 text-base leading-relaxed text-secondary-foreground">Some live events are sold separately. You'll see the price on the event page before you pay.</p></>}
          </div>
        </section>

        <section className="page-shell mt-4"><div className="rounded-lg bg-elevated p-6 sm:p-8"><h2 className="type-section">Plans for creators</h2><p className="mt-2 max-w-2xl text-base text-secondary-foreground">Coming soon. We'll publish the details here first.</p></div></section>

        <section className="page-shell section-gap">
          <h2 className="type-section mb-5">Common questions</h2>
          <div className="grid gap-x-12 gap-y-7 md:grid-cols-2">
            {[...(showPlans ? open : closed), ...always].map((f) => <div key={f.q} className="max-w-prose"><h3 className="font-sans text-base font-semibold">{f.q}</h3><p className="mt-1.5 text-base leading-relaxed text-secondary-foreground">{f.a}</p></div>)}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
