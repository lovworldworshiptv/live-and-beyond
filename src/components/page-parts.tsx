import type { ReactNode } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/** Shared page opening: one heading, one line of help, and optional controls beside it. */
export function PageIntro({ title, description, children }: { title: ReactNode; description?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between md:gap-10">
      <div className="min-w-0">
        <h1 className="type-display">{title}</h1>
        {description && <p className="mt-3 max-w-2xl text-base leading-relaxed text-secondary-foreground">{description}</p>}
      </div>
      {children && <div className="w-full min-w-0 shrink-0 md:w-72">{children}</div>}
    </div>
  );
}

/** Filter choice. Selection is neutral; maroon stays reserved for actions and live states. */
export function FilterChip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "inline-flex h-11 shrink-0 snap-start items-center gap-2 whitespace-nowrap rounded-md px-4 text-sm font-medium transition-colors duration-200 active:opacity-80",
        selected ? "bg-foreground text-background" : "bg-surface text-secondary-foreground hover:bg-elevated hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

/** Empty, filtered and failed states: what happened, then what to do next. */
export function StateMessage({ title, description, action, role }: { title: string; description?: string; action?: ReactNode; role?: "status" | "alert" }) {
  return (
    <div role={role} className="max-w-xl py-12 sm:py-16">
      <h2 className="type-section">{title}</h2>
      {description && <p className="mt-2 text-base text-secondary-foreground">{description}</p>}
      {action && <div className="mt-5 flex flex-wrap gap-3">{action}</div>}
    </div>
  );
}

export function LoadFailed({ what }: { what: string }) {
  return (
    <StateMessage
      role="alert"
      title={`${what} didn't load`}
      description="Check your internet connection, then try again."
      action={<Button className="h-11" onClick={() => window.location.reload()}>Try again</Button>}
    />
  );
}

const FRAME = { poster: "aspect-[2/3]", landscape: "aspect-video", wide: "aspect-video", square: "aspect-square" } as const;

/** Placeholders hold the exact artwork space so nothing moves when content arrives. */
export function CardSkeletons({ shape, count = 6 }: { shape: keyof typeof FRAME; count?: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} aria-hidden="true" className="min-w-0">
          <div className={cn("skeleton-block rounded-md", FRAME[shape])} />
          <div className="skeleton-block mt-3 h-4 w-3/4 rounded-sm" />
          <div className="skeleton-block mt-2 h-3 w-1/2 rounded-sm" />
        </div>
      ))}
    </>
  );
}

export function SearchField({ id, value, onChange, label, className }: { id?: string; value: string; onChange: (value: string) => void; label: string; className?: string }) {
  return (
    <div className={cn("relative min-w-0", className)}>
      <Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        placeholder={label}
        className="h-11 w-full rounded-md bg-surface pl-10 pr-3 text-base transition-colors duration-200 placeholder:text-muted-foreground hover:bg-elevated md:text-sm"
      />
    </div>
  );
}
