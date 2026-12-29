import { useEffect, useMemo, useState } from "react";
import { Bell, CalendarDays, ArrowRight } from "lucide-react";
import { useCmsSponsors, useCmsEvents, type CmsSponsor, type CmsEvent } from "@/lib/cms-catalog";

type Slide =
  | { kind: "sponsor"; sponsor: CmsSponsor }
  | { kind: "event"; event: CmsEvent };

type Props = {
  placement: string;
  section?: string;
  channelId?: string;
  eventId?: string;
  /** Include events flagged is_sponsored (home only). */
  includeSponsoredEvents?: boolean;
  intervalMs?: number;
  className?: string;
};

export function SponsorBanner({
  placement,
  section,
  channelId,
  eventId,
  includeSponsoredEvents = false,
  intervalMs = 6000,
  className,
}: Props) {
  const { sponsors } = useCmsSponsors({ placement, section, channelId, eventId });
  const { events } = useCmsEvents(includeSponsoredEvents ? 24 : 0);

  const slides = useMemo<Slide[]>(() => {
    const s: Slide[] = sponsors.map((sp) => ({ kind: "sponsor", sponsor: sp }));
    if (includeSponsoredEvents) {
      events
        .filter((e) => e.isSponsored)
        .forEach((e) => s.push({ kind: "event", event: e }));
    }
    return s;
  }, [sponsors, events, includeSponsoredEvents]);

  const [idx, setIdx] = useState(0);
  useEffect(() => {
    if (slides.length < 2) return;
    const t = setInterval(() => setIdx((i) => (i + 1) % slides.length), intervalMs);
    return () => clearInterval(t);
  }, [slides.length, intervalMs]);

  useEffect(() => {
    if (idx >= slides.length) setIdx(0);
  }, [slides.length, idx]);

  if (slides.length === 0) return null;

  return (
    <section className={className ?? "page-shell section-gap"}>
      <div className="relative overflow-hidden rounded-lg h-[240px] md:h-[260px] lg:h-[300px]">
        {slides.map((slide, i) => (
          <div
            key={i}
            className="absolute inset-0 transition-opacity duration-300"
            style={{ opacity: i === idx ? 1 : 0, pointerEvents: i === idx ? "auto" : "none" }}
          >
            {slide.kind === "sponsor" ? (
              <SponsorSlide sponsor={slide.sponsor} />
            ) : (
              <EventSlide event={slide.event} />
            )}
          </div>
        ))}
        {slides.length > 1 && (
          <div className="absolute bottom-0 right-2 z-10 flex">
            {slides.map((_, i) => (
              <button
                key={i}
                aria-label={`Go to slide ${i + 1}`}
                onClick={() => setIdx(i)}
                className="grid h-11 w-8 place-items-center"
              >
                <span className={`h-1.5 rounded-full transition-[width] duration-200 ${i === idx ? "w-6 bg-foreground" : "w-1.5 bg-foreground/50"}`} />
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function SponsorSlide({ sponsor }: { sponsor: CmsSponsor }) {
  return (
    <div className="relative w-full h-full">
      {sponsor.imageUrl ? (
        <>
          <img src={sponsor.imageUrl} alt={sponsor.name} className="absolute inset-0 size-full object-cover" />
          <div className="absolute inset-0 bg-linear-to-r from-background/90 via-background/60 to-transparent" />
        </>
      ) : (
        <div className="absolute inset-0 bg-surface" />
      )}
      <div className="relative h-full px-6 md:px-10 lg:px-14 flex flex-col justify-center gap-3 max-w-3xl">
        <div className="text-sm text-secondary-foreground">
          Sponsored by {sponsor.name}
        </div>
        {sponsor.headline && (
          <h3 className="type-section lg:!text-3xl">
            {sponsor.headline}
          </h3>
        )}
        {sponsor.description && (
          <p className="text-sm md:text-base text-secondary-foreground line-clamp-2">{sponsor.description}</p>
        )}
        {sponsor.ctaUrl && sponsor.ctaLabel && (
          <div>
            <a
              href={sponsor.ctaUrl}
              target={sponsor.ctaUrl.startsWith("http") ? "_blank" : undefined}
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 h-11 rounded-md bg-foreground text-background font-semibold hover:bg-secondary-foreground transition text-sm"
            >
              {sponsor.ctaLabel} <ArrowRight className="size-4" />
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

function EventSlide({ event }: { event: CmsEvent }) {
  const d = new Date(event.startsAt);
  const date = d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  const time = d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  return (
    <div className="relative w-full h-full">
      {event.coverUrl ? (
        <>
          <img src={event.coverUrl} alt={event.name} className="absolute inset-0 size-full object-cover" />
          <div className="absolute inset-0 bg-linear-to-r from-background/90 via-background/60 to-transparent" />
        </>
      ) : (
        <div className="absolute inset-0 bg-surface" />
      )}
      <div className="relative h-full px-6 md:px-10 lg:px-14 flex flex-col justify-center gap-3 max-w-3xl">
        <div className="text-sm text-secondary-foreground">
          Featured event
        </div>
        <h3 className="type-section lg:!text-3xl">
          {event.name}
        </h3>
        <p className="text-sm md:text-base text-secondary-foreground">
          {date} · {time}
          {event.description ? ` — ${event.description}` : ""}
        </p>
        <div className="flex gap-2">
          <button className="inline-flex items-center gap-2 px-4 h-11 rounded-md bg-foreground text-background font-semibold hover:bg-secondary-foreground transition text-sm">
            <Bell className="size-4" /> Notify Me
          </button>
          <button className="inline-flex items-center gap-2 px-4 h-11 rounded-md bg-elevated font-medium hover:bg-surface transition text-sm">
            <CalendarDays className="size-4" /> Add
          </button>
        </div>
      </div>
    </div>
  );
}
