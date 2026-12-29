import { createFileRoute, Link } from "@tanstack/react-router";
import { Fragment, useState } from "react";
import { Check, Tv, Radio, Download, ShieldCheck } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing — Lettflix" },
      {
        name: "description",
        content:
          "One subscription. Live TV, radio, podcasts and premium on-demand from the LoveWorld network. Choose the plan that fits your household.",
      },
      { property: "og:title", content: "Pricing — Lettflix" },
      {
        property: "og:description",
        content:
          "Unified subscription for Live TV, radio, podcasts and premium on-demand. Plans for individuals, families and creators.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PricingPage,
});

type Plan = {
  id: string;
  name: string;
  tagline: string;
  monthly: number;
  yearly: number;
  featured?: boolean;
  cta: string;
  features: string[];
  limits: { label: string; value: string }[];
};

const plans: Plan[] = [
  {
    id: "free",
    name: "Free",
    tagline: "Sample the network",
    monthly: 0,
    yearly: 0,
    cta: "Get started",
    features: [
      "Access to 20+ free live channels",
      "Ad-supported streaming in HD",
      "Radio stations & podcasts",
      "Watch on 1 device at a time",
    ],
    limits: [
      { label: "Video quality", value: "Up to 720p" },
      { label: "Simultaneous streams", value: "1" },
      { label: "Downloads", value: "—" },
    ],
  },
  {
    id: "standard",
    name: "Standard",
    tagline: "For everyday viewers",
    monthly: 9.99,
    yearly: 99,
    cta: "Start Standard",
    features: [
      "All 200+ live channels, ad-free",
      "Full on-demand library in Full HD",
      "Radio & podcast archives",
      "Download for offline on 2 devices",
      "Personalised recommendations",
    ],
    limits: [
      { label: "Video quality", value: "Full HD 1080p" },
      { label: "Simultaneous streams", value: "2" },
      { label: "Downloads", value: "50 titles" },
    ],
  },
  {
    id: "premium",
    name: "Premium",
    tagline: "The complete broadcast",
    monthly: 15.99,
    yearly: 159,
    featured: true,
    cta: "Go Premium",
    features: [
      "Everything in Standard",
      "4K Ultra HD + HDR where available",
      "Dolby Atmos immersive audio",
      "Early access to premieres & events",
      "Exclusive creator-only channels",
      "Watch on 4 devices at a time",
    ],
    limits: [
      { label: "Video quality", value: "4K Ultra HD + HDR" },
      { label: "Simultaneous streams", value: "4" },
      { label: "Downloads", value: "Unlimited" },
    ],
  },
  {
    id: "family",
    name: "Family",
    tagline: "Up to 7 profiles",
    monthly: 22.99,
    yearly: 229,
    cta: "Start Family",
    features: [
      "Everything in Premium",
      "Up to 7 personalised profiles",
      "Kids mode with parental controls",
      "Shared watchlists & family rooms",
      "Watch on 6 devices at a time",
    ],
    limits: [
      { label: "Video quality", value: "4K Ultra HD + HDR" },
      { label: "Simultaneous streams", value: "6" },
      { label: "Downloads", value: "Unlimited" },
    ],
  },
];

const comparisonRows: {
  section: string;
  rows: { label: string; values: (string | boolean)[] }[];
}[] = [
  {
    section: "Live TV & Radio",
    rows: [
      { label: "Free live channels", values: [true, true, true, true] },
      { label: "Premium live channels", values: [false, true, true, true] },
      { label: "Live events & premieres", values: [false, true, true, true] },
      { label: "Radio stations & podcasts", values: [true, true, true, true] },
    ],
  },
  {
    section: "On-Demand",
    rows: [
      { label: "On-demand library", values: ["Limited", "Full", "Full + Early", "Full + Early"] },
      { label: "Video quality", values: ["720p", "1080p", "4K HDR", "4K HDR"] },
      { label: "Dolby Atmos", values: [false, false, true, true] },
      { label: "Downloads", values: ["—", "50", "Unlimited", "Unlimited"] },
    ],
  },
  {
    section: "Household",
    rows: [
      { label: "Simultaneous streams", values: ["1", "2", "4", "6"] },
      { label: "Profiles", values: ["1", "2", "3", "7"] },
      { label: "Kids mode", values: [false, true, true, true] },
    ],
  },
  {
    section: "Experience",
    rows: [
      { label: "Ad-free viewing", values: [false, true, true, true] },
      { label: "Personalised recommendations", values: [false, true, true, true] },
      { label: "Exclusive creator channels", values: [false, false, true, true] },
    ],
  },
];

const faqs = [
  {
    q: "Can I switch or cancel my plan anytime?",
    a: "Yes. Upgrade, downgrade or cancel from Account → Subscription at any time. Changes take effect at the end of your billing cycle.",
  },
  {
    q: "How does the creator revenue share work?",
    a: "A share of every subscription is allocated to a creator pool and paid out monthly based on your actual watch time across channels and on-demand content.",
  },
  {
    q: "What devices are supported?",
    a: "Web, iOS, Android, Apple TV, Android TV, Roku, and most smart TVs. Chromecast and AirPlay are supported on all paid plans.",
  },
  {
    q: "Is there a student or ministry discount?",
    a: "Yes. Verified students save 40% on Standard, and registered ministries can request the Enterprise tier for multi-campus deployments.",
  },
  {
    q: "Do you offer a free trial?",
    a: "Every paid plan starts with a 14-day free trial. No charges if you cancel before it ends.",
  },
];

function PricingPage() {
  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly");

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />

      <section className="page-shell page-top pb-10">
          <h1 className="type-display max-w-3xl">Pricing built for every kind of viewer</h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-secondary-foreground">
            Live TV, radio, podcasts and premium on-demand from the entire
            LoveWorld network. Cancel anytime. 14-day free trial on every paid plan.
          </p>

          {/* Toggle */}
          <div className="mt-6 inline-flex rounded-md bg-surface p-1">
            <button
              aria-pressed={cycle === "monthly"}
              onClick={() => setCycle("monthly")}
              className={`h-11 rounded-sm px-5 text-sm font-medium transition-colors duration-200 ${
                cycle === "monthly"
                  ? "bg-foreground text-background"
                  : "text-[color:var(--secondary-foreground)]"
              }`}
            >
              Monthly
            </button>
            <button
              aria-pressed={cycle === "yearly"}
              onClick={() => setCycle("yearly")}
              className={`h-11 rounded-sm px-5 text-sm font-medium transition-colors duration-200 inline-flex items-center gap-2 ${
                cycle === "yearly"
                  ? "bg-foreground text-background"
                  : "text-[color:var(--secondary-foreground)]"
              }`}
            >
              Yearly
              <span className="text-sm font-normal opacity-80">
                Save 17%
              </span>
            </button>
          </div>
      </section>

      {/* Plans */}
      <section className="page-shell">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {plans.map((p) => {
            const price = cycle === "monthly" ? p.monthly : p.yearly / 12;
            return (
              <div
                key={p.id}
                className={`relative flex flex-col rounded-lg p-6 ${
                  p.featured
                    ? "bg-elevated"
                    : "bg-surface"
                }`}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="type-section">{p.name}</h2>
                  {p.featured && <span className="text-sm font-medium text-secondary-foreground">Most popular</span>}
                </div>
                <div className="mt-1 text-sm text-secondary-foreground">
                  {p.tagline}
                </div>
                <div className="mt-5">
                  <div className="flex items-baseline gap-1">
                    <span className="font-display text-4xl font-bold tabular-nums">
                      ${price.toFixed(price % 1 === 0 ? 0 : 2)}
                    </span>
                    <span className="text-sm text-[color:var(--muted-foreground)]">
                      /mo
                    </span>
                  </div>
                  {cycle === "yearly" && p.yearly > 0 && (
                    <div className="mt-1 text-sm text-muted-foreground">
                      Billed ${p.yearly}/year
                    </div>
                  )}
                  {p.monthly === 0 && (
                    <div className="mt-1 text-sm text-muted-foreground">
                      Free forever
                    </div>
                  )}
                </div>
                {p.monthly === 0 ? <Button asChild className="mt-5 h-11"><Link to="/auth">{p.cta}</Link></Button> : <Button variant="outline" disabled className="mt-5 h-11">Paid plans coming soon</Button>}
                <ul className="mt-6 space-y-2.5 flex-1">
                  {p.features.map((f) => (
                    <li
                      key={f}
                      className="flex items-start gap-2 text-sm text-[color:var(--secondary-foreground)]"
                    >
                      <Check className="size-4 mt-0.5 shrink-0 text-muted-foreground" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-5 pt-5 border-t border-border space-y-2">
                  {p.limits.map((l) => (
                    <div
                      key={l.label}
                      className="flex items-center justify-between gap-3 text-sm"
                    >
                      <span className="text-[color:var(--muted-foreground)]">
                        {l.label}
                      </span>
                      <span className="font-medium">{l.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Value strip */}
      <section className="section-gap">
        <div className="page-shell grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Tv, title: "200+ live channels", desc: "News, worship, music, kids and more" },
            { icon: Radio, title: "Radio & podcasts", desc: "Curated stations and on-demand shows" },
            { icon: Download, title: "Watch offline", desc: "Download to iOS & Android" },
            { icon: ShieldCheck, title: "No hidden fees", desc: "Cancel anytime, prorated refunds" },
          ].map((item) => (
            <div key={item.title} className="flex items-start gap-3">
              <item.icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
              <div>
                <div className="font-semibold">{item.title}</div>
                <div className="text-sm text-[color:var(--muted-foreground)]">
                  {item.desc}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Compare table */}
      <section className="page-shell section-gap">
        <div className="mb-5">
          <h2 className="type-section">
            Every feature, side by side
          </h2>
        </div>
        <div className="relative overflow-x-auto rounded-lg bg-surface">
          <table className="w-full min-w-[40rem] text-sm">
            <thead>
              <tr className="text-left">
                <th className="p-4 font-medium text-[color:var(--muted-foreground)] w-1/3">
                  Features
                </th>
                {plans.map((p) => (
                  <th key={p.id} className="p-4 font-semibold">
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {comparisonRows.map((group) => (
                <Fragment key={group.section}>
                  <tr className="bg-elevated">
                    <td
                      colSpan={5}
                      className="px-4 py-2 text-sm font-semibold"
                    >
                      {group.section}
                    </td>
                  </tr>
                  {group.rows.map((row) => (
                    <tr key={row.label} className="border-t border-border">
                      <td className="p-4 text-[color:var(--secondary-foreground)]">
                        {row.label}
                      </td>
                      {row.values.map((v, i) => (
                        <td key={i} className="p-4">
                          {typeof v === "boolean" ? (
                            v ? (
                              <><Check aria-hidden="true" className="size-4" /><span className="sr-only">Included</span></>
                            ) : (
                              <span className="text-[color:var(--muted-foreground)]">
                                —
                              </span>
                            )
                          ) : (
                            <span className="font-medium">{v}</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Creator callout */}
      <section className="page-shell section-gap">
        <div className="rounded-lg bg-surface p-6 sm:p-10 lg:p-12">
          <div className="max-w-2xl">
            <h2 className="type-section">
              Earn from every minute watched
            </h2>
            <p className="mt-3 text-[color:var(--secondary-foreground)]">
              Lettflix runs on a performance-based revenue share. A dedicated
              portion of every subscription is paid out monthly to creators,
              proportional to their watch time. No middlemen, no fixed CPMs.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/studio"
                className="h-11 px-5 rounded-md bg-primary text-primary-foreground font-semibold text-sm inline-flex items-center gap-2 transition-[filter] duration-200 hover:brightness-125"
              >
                Open Creator Portal
              </Link>
              <Link
                to="/enterprise"
                className="h-11 px-5 rounded-md bg-elevated font-medium text-sm transition-colors duration-200 hover:bg-secondary inline-flex items-center"
              >
                Enterprise partnerships
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="page-shell section-gap">
        <div className="mb-5">
          <h2 className="type-section">
            Common questions
          </h2>
        </div>
        <div className="grid gap-x-12 gap-y-7 md:grid-cols-2">
          {faqs.map((f) => (
            <div
              key={f.q}
              className="max-w-prose"
            >
              <h3 className="font-sans text-base font-semibold">{f.q}</h3>
              <div className="mt-1.5 text-base leading-relaxed text-secondary-foreground">
                {f.a}
              </div>
            </div>
          ))}
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
