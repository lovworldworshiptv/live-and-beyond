import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronDown, MonitorPlay, Clapperboard, AudioLines, BookmarkCheck, ArrowRight } from "lucide-react";
import logoIcon from "@/assets/lettflix-icon.png.asset.json";
import heroBg from "@/assets/landing-hero.png.asset.json";
import { Button } from "@/components/ui/button";
import { AppDownloadActions } from "@/components/app-download-actions";
import { appInstallPlatform } from "@/lib/app-install";
import type { AppDownloadPlatform } from "@/lib/app-download";
import { useCmsSetting } from "@/lib/cms-catalog";
import { DEFAULT_APP_LINKS, type AppLinks } from "@/lib/share-link.functions";
import liveImage from "@/assets/ecosystem-live.jpg";
import cinemaImage from "@/assets/ecosystem-cinema.jpg";
import radioImage from "@/assets/ecosystem-radio.jpg";
import personalImage from "@/assets/ecosystem-personal.jpg";

const FEATURES = [
  {
    icon: MonitorPlay,
    image: liveImage,
    imageTitle: "Live TV",
    title: "Live channels, always on",
    body: "Broadcast-grade live TV from ministries, broadcasters and creators around the world — no cable box required.",
  },
  {
    icon: Clapperboard,
    image: cinemaImage,
    imageTitle: "On Demand",
    title: "Movies, series & documentaries",
    body: "Discover movies, series and documentaries alongside live channels in the Lettflix catalogue.",
  },
  {
    icon: AudioLines,
    image: radioImage,
    imageTitle: "Radio & Podcasts",
    title: "Radio & podcasts",
    body: "Listen to live radio and discover podcasts from broadcasters and creators.",
  },
  {
    icon: BookmarkCheck,
    image: personalImage,
    imageTitle: "Your Watchlist",
    title: "Make it your own",
    body: "Save titles to your watchlist and return to content you have started watching.",
  },
];

const FAQS = [
  {
    q: "What is Lettflix?",
    a: "Lettflix is a digital television ecosystem that unifies live TV, radio, podcasts and on-demand entertainment in one place.",
  },
  {
    q: "How much does Lettflix cost?",
    a: "Creating an account and watching free channels, radio and on-demand titles costs nothing. The Pricing page shows whether paid plans are open and what they cost. Some live events are sold separately, with the price shown before you pay.",
  },
  {
    q: "Where can I watch?",
    a: "Watch in your browser on desktop, tablet and mobile. Content availability depends on the channel.",
  },
  {
    q: "Is there a subscription to cancel?",
    a: "No. A Lettflix plan never renews by itself, so there is nothing to cancel. You choose when to pay again.",
  },
  {
    q: "Is there content for kids?",
    a: "Check individual title information before choosing content for children. Content availability varies by channel.",
  },
];

function StartHereCta({ label = "Create your account", className = "" }: { label?: string; className?: string }) {
  return (
    <Button asChild className={`flex h-12 w-fit px-6 text-base font-semibold ${className}`}>
    <Link
      to="/auth"
      search={{ mode: "signup" as const }}
      className="group relative"
    >
      <span className="relative">{label}</span>
      <ArrowRight className="relative size-4 transition-transform duration-300 group-hover:translate-x-1" />
    </Link>
    </Button>
  );
}

export function LandingPage() {
  const [open, setOpen] = useState<number | null>(null);
  const [platform, setPlatform] = useState<AppDownloadPlatform>("desktop");
  const { value: appLinks } = useCmsSetting<AppLinks>("appLinks", DEFAULT_APP_LINKS);

  useEffect(() => {
    setPlatform(appInstallPlatform(navigator.userAgent, navigator.maxTouchPoints));
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* HERO */}
      <section className="relative isolate overflow-hidden">
        <img
          src={heroBg.url}
          alt="A mosaic of Lettflix film and series posters"
          className="absolute inset-0 size-full object-cover landing-kenburns"
        />
        <div className="absolute inset-0 landing-overlay" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-background to-transparent" />

        <div className="relative page-shell flex flex-col">
          <header className="flex items-center justify-between py-5">
            <Link to="/" className="group flex items-center gap-2.5 landing-fade-up">
              <img src={logoIcon.url} alt="Lettflix" className="size-8 sm:size-9" />
              <span className="font-display text-brand-gold text-xl font-extrabold tracking-tight sm:text-2xl">
                LETT<span className="text-live-bright">FLIX</span>
              </span>
            </Link>
            <Link
              to="/auth"
              search={{ mode: "signin" as const }}
              className="landing-fade-up inline-flex h-11 items-center rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground transition-[filter] duration-200 hover:brightness-125"
            >
              Sign in
            </Link>
          </header>

          <div className="mx-auto max-w-3xl pb-8 pt-16 text-center sm:pt-24 lg:pt-28">
            <h1 style={{ animationDelay: "250ms" }} className="landing-fade-up font-display text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">
              <span className="landing-shimmer-text block">
                Lettflix
                <br />
                <span className="text-2xl sm:text-4xl">Live TV and on-demand, together.</span>
              </span>
            </h1>
            <p style={{ animationDelay: "400ms" }} className="landing-fade-up mx-auto mt-4 max-w-xl text-base text-secondary-foreground">
              Watch live channels, discover movies and series, or listen to radio and podcasts — all in one place.
            </p>
            <div style={{ animationDelay: "550ms" }} className="landing-fade-up cta-row mt-7 flex flex-wrap items-center justify-center gap-3">
              <StartHereCta />
              <Button asChild variant="outline" className="h-12 bg-background/50 px-6 text-base">
                <Link to="/pricing">Explore plans</Link>
              </Button>
            </div>
            <div style={{ animationDelay: "650ms" }} className="landing-fade-up mx-auto mt-5 w-full max-w-2xl">
              <p className="text-sm font-semibold">Get the Lettflix app for a better experience</p>
              <AppDownloadActions links={appLinks} platform={platform} className="mt-3 sm:grid-cols-2" />
              <p className="mt-2 text-sm leading-relaxed text-secondary-foreground">Direct download for Android · Loveworld AppStore may require sign-in.</p>
            </div>
            <Button variant="ghost" size="icon" aria-label="Explore more about Lettflix" className="mx-auto mt-10 size-11 rounded-full border border-foreground/20 hover:bg-foreground/10 hover:text-foreground" onClick={() => document.getElementById("landing-discover")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" })}>
              <ChevronDown aria-hidden className="size-5" />
            </Button>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="landing-discover" className="page-shell scroll-mt-4 py-14 sm:py-20">
        <div>
          <h2 className="type-section sm:!text-3xl">
            More than streaming, a broadcast ecosystem
          </h2>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f, i) => (
            <div key={f.title} className="h-full">
              <article data-feature={i} className="group ecosystem-feature relative h-full min-w-0 overflow-hidden rounded-lg p-5">
                <img src={f.image} alt={f.imageTitle} loading="lazy" width={1088} height={608} className="ecosystem-feature-image absolute -right-8 -top-8 size-28 rounded-md object-cover" />
                <div className="relative mb-5 h-24">
                  <div className="relative z-10 flex max-w-[55%] flex-col items-start gap-2">
                    <span aria-hidden className="ecosystem-feature-icon grid size-11 shrink-0 place-items-center"><f.icon className="size-6" strokeWidth={1.5} /></span>
                    <span className="text-xs font-semibold">{f.imageTitle}</span>
                  </div>
                </div>
                <div>
                  <h3 className="text-base font-semibold">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed">{f.body}</p>
                </div>
              </article>
            </div>
          ))}
        </div>
      </section>

      {/* DEVICES STRIP */}
      <section className="bg-surface">
        <div className="page-shell grid items-center gap-8 py-14 lg:grid-cols-2 lg:py-20">
          <div>
            <h2 className="type-section sm:!text-3xl">
              Watch everywhere. Pick up where you left off.
            </h2>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-[color:var(--muted-foreground)] sm:text-base">
               Browse Lettflix on your laptop, tablet or phone. Save titles to your watchlist and return to your recently watched content.
            </p>
            <div className="mt-6 flex flex-wrap gap-2 text-xs text-[color:var(--muted-foreground)]">
              {["Desktop", "Tablet", "Mobile", "Smart TV browser"].map((d) => (
                <span key={d} className="rounded-md bg-elevated px-3 py-1.5 text-sm">
                  {d}
                </span>
              ))}
            </div>
          </div>
          <div>
            <div className="relative overflow-hidden rounded-lg">
              <img src={heroBg.url} alt="Lettflix catalogue preview" className="aspect-[16/9] w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent" />
              <div className="absolute bottom-4 left-4 flex items-center gap-2 text-sm font-medium">
                Live and on-demand, one place
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl px-4 py-14 sm:px-8 sm:py-20">
        <div>
          <h2 className="text-center type-section sm:!text-3xl">
            Frequently asked questions
          </h2>
        </div>
        <div className="mt-8 space-y-2">
          {FAQS.map((f, i) => (
            <div key={f.q}>
            <div className="overflow-hidden rounded-md bg-surface">
              <Button variant="ghost"
                type="button"
                onClick={() => setOpen(open === i ? null : i)}
                aria-expanded={open === i}
                className="flex h-auto min-h-14 w-full items-center justify-between gap-4 whitespace-normal rounded-none px-5 py-4 text-left text-base font-semibold"
              >
                {f.q}
                <ChevronDown className={`size-5 shrink-0 transition-transform duration-300 ${open === i ? "rotate-180" : ""}`} />
              </Button>
              <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${open === i ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                <div className="overflow-hidden">
                  <p className="px-5 pb-5 text-base leading-relaxed text-[color:var(--muted-foreground)]">
                    {f.a}
                  </p>
                </div>
              </div>
            </div>
            </div>
          ))}
        </div>
        <p className="mt-10 text-center text-sm text-[color:var(--muted-foreground)]">
          Ready to watch? Get started in seconds.
        </p>
        <StartHereCta className="mx-auto mt-7" />
      </section>

      {/* FOOTER */}
      <footer className="border-t border-border">
        <div className="page-shell py-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link to="/" className="flex items-center gap-2">
              <img src={logoIcon.url} alt="Lettflix" className="size-7" />
              <span className="font-display font-extrabold tracking-tight text-brand-gold">
                LETT<span className="text-live-bright">FLIX</span>
              </span>
            </Link>
            <div className="flex flex-wrap gap-5 text-sm text-[color:var(--muted-foreground)]">
              <Link to="/pricing" className="transition-colors duration-200 hover:text-foreground">Pricing</Link>
              <Link to="/enterprise" className="transition-colors duration-200 hover:text-foreground">Enterprise</Link>
              <Link to="/privacy" className="transition-colors duration-200 hover:text-foreground">Privacy</Link>
              <Link to="/terms" className="transition-colors duration-200 hover:text-foreground">Terms</Link>
              <Link to="/cookies" className="transition-colors duration-200 hover:text-foreground">Cookies</Link>
              <Link to="/auth" search={{ mode: "signin" as const }} className="transition-colors duration-200 hover:text-foreground">Sign In</Link>
            </div>
          </div>
          <p className="mt-6 text-xs text-[color:var(--muted-foreground)]">
            © {new Date().getFullYear()} Lettflix — LoveWorld Entertainment Flix. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
