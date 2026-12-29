import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

export type RailShape = "poster" | "landscape" | "wide" | "square" | "live" | "rank";

/** One horizontal shelf. The shape sets how many cards fit at each screen size. */
export function Row({
  title,
  subtitle,
  children,
  action,
  shape = "landscape",
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
  shape?: RailShape;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  useEffect(() => {
    const rail = ref.current;
    if (!rail) return;
    const measure = () => {
      const start = rail.scrollLeft <= 4;
      const end = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4;
      setEdges((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
    };
    measure();
    rail.addEventListener("scroll", measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(rail);
    return () => {
      rail.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, [children]);

  const scroll = (dir: 1 | -1) => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: reduced ? "instant" : "smooth" });
  };

  return (
    <section className="page-shell section-gap">
      <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:items-end">
        <div className="min-w-0">
          <h2 className="type-section">{title}</h2>
          {subtitle && <p className="mt-1 hidden text-sm text-muted-foreground sm:block">{subtitle}</p>}
        </div>
        {action && <div className="sm:-mb-2.5">{action}</div>}
      </div>
      <div className="group/rail relative">
        <div ref={ref} data-rail={shape} className="media-rail scrollbar-none">
          {children}
        </div>
        {!edges.start && <RailArrow side="left" label={`Scroll ${title} back`} onClick={() => scroll(-1)} />}
        {!edges.end && <RailArrow side="right" label={`Scroll ${title} forward`} onClick={() => scroll(1)} />}
      </div>
    </section>
  );
}

function RailArrow({ side, label, onClick }: { side: "left" | "right"; label: string; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`rail-arrow absolute z-20 size-12 place-items-center rounded-full bg-foreground text-background transition-opacity duration-200 active:opacity-80 ${side === "left" ? "-left-4" : "-right-4"}`}
    >
      <Icon className="size-6" />
    </button>
  );
}
