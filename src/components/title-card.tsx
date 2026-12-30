import { Link } from "@tanstack/react-router";
import { Play, Plus, Check, Info, Volume2, VolumeX } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMyList, useProgress, useSettings } from "@/lib/personal";
import { useHlsAttach } from "@/hooks/use-hls";
import { ShareMenu } from "./share-menu";
import type { Title } from "@/lib/catalog";
import { MovieArtwork } from "./movie-artwork";
import { PremiumLabel } from "./billing/premium-gate";
import { isFresh } from "@/lib/fresh";
import { titleCase } from "@/lib/title-case";

const PREVIEW_WIDTH = 340;

export function TitleCard({
  t,
  shape = "poster",
  preview = true,
  meta,
}: {
  t: Title;
  /** Films and series are tall, podcasts and music square, everything resumable or mixed is wide. */
  shape?: "poster" | "landscape" | "square";
  preview?: boolean;
  /** Replaces the kind and year under the title, e.g. "40% left". */
  meta?: string;
}) {
  const [open, setOpen] = useState(false);
  const [muted, setMuted] = useState(true);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const openTimer = useRef<number | null>(null);
  const closeTimer = useRef<number | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const { has, toggle } = useMyList();
  const { items } = useProgress();
  const { settings } = useSettings();
  const progress = items.find((i) => i.titleId === t.id);
  const inList = has(t.id);

  const clearTimers = () => {
    if (openTimer.current) window.clearTimeout(openTimer.current);
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
  };
  const openSoon = () => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    clearTimers();
    openTimer.current = window.setTimeout(() => setOpen(true), 320);
  };
  const closeSoon = () => {
    clearTimers();
    closeTimer.current = window.setTimeout(() => {
      setOpen(false);
      setMuted(true);
    }, 120);
  };
  const cancelClose = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
  };

  // Compute fixed position for the preview based on card rect
  useLayoutEffect(() => {
    if (!open || !cardRef.current) return;
    const compute = () => {
      const card = cardRef.current;
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const vw = window.innerWidth;
      const gutter = 12;
      let left = rect.left + rect.width / 2 - PREVIEW_WIDTH / 2;
      if (left < gutter) left = gutter;
      if (left + PREVIEW_WIDTH > vw - gutter) left = vw - gutter - PREVIEW_WIDTH;
      // Preview roughly 360px tall; try to open upward slightly overlapping the card
      const previewHeight = 380;
      let top = rect.top - 24;
      if (top < gutter) top = rect.top + rect.height + 8;
      if (top + previewHeight > window.innerHeight - gutter) {
        top = Math.max(gutter, window.innerHeight - gutter - previewHeight);
      }
      setPos({ left, top });
    };
    compute();
    window.addEventListener("scroll", compute, true);
    window.addEventListener("resize", compute);
    return () => {
      window.removeEventListener("scroll", compute, true);
      window.removeEventListener("resize", compute);
    };
  }, [open]);

  const previewSrc = settings.autoplayPreviews && !t.premium ? t.streamUrl : undefined;
  useHlsAttach(videoRef as React.MutableRefObject<HTMLVideoElement | HTMLAudioElement | null>, previewSrc, open);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (open) {
      v.muted = muted;
      v.play().catch(() => {});
    } else {
      v.pause();
      try { v.currentTime = 0; } catch { /* ignore */ }
    }
  }, [open, muted]);

  useEffect(() => () => {
    if (openTimer.current) window.clearTimeout(openTimer.current);
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
  }, []);

  const name = titleCase(t.title);
  // Tall artwork carries no caption of its own, so the title moves below it.
  const [tallArt, setTallArt] = useState(false);
  const titleOnPoster = shape === "poster" && !tallArt;
  const watched = progress && progress.positionPct > 0 && progress.positionPct < 98 ? Math.max(4, progress.positionPct) : null;

  return (
    <div
      ref={cardRef}
      className="group relative min-w-0"
      onMouseEnter={preview ? openSoon : undefined}
      onMouseLeave={preview ? closeSoon : undefined}
    >
      <Link
        to="/movies/$titleId"
        params={{ titleId: t.id }}
        className="block rounded-md active:opacity-80"
      >
        <div className={`art-frame rounded-md ${shape === "poster" ? "aspect-[2/3]" : shape === "square" ? "aspect-square" : "aspect-video"}`}>
          {shape === "poster" ? (
            <PosterArt t={t} name={name} tall={tallArt} onTall={setTallArt} />
          ) : (
            <MovieArtwork
              src={shape === "square" ? t.cover : t.hero || t.cover}
              fallbackSrc={shape === "square" ? t.hero : t.cover}
              alt=""
              loading="lazy"
              className="size-full object-cover"
            />
          )}
          {isFresh(t) && <span className="absolute left-2 top-2 rounded-sm bg-foreground px-2 py-1 text-xs font-semibold text-background">Fresh</span>}
          {t.premium && <span className="absolute right-2 top-2"><PremiumLabel /></span>}
          {watched !== null && (
            <div role="progressbar" aria-label={`${name} viewing progress`} aria-valuenow={Math.round(watched)} aria-valuemin={0} aria-valuemax={100} className="absolute inset-x-0 bottom-0 h-1 bg-background/70">
              <div className="h-full bg-live-bright" style={{ width: `${watched}%` }} />
            </div>
          )}
        </div>
        {titleOnPoster ? <span className="sr-only">{name}</span> : <div className="mt-3 line-clamp-1 text-[0.9375rem] font-semibold leading-snug">{name}</div>}
        <div className={`truncate text-sm text-muted-foreground ${titleOnPoster ? "mt-2.5" : "mt-0.5"}`}>{meta ?? [t.kind, t.year].filter(Boolean).join(", ")}</div>
      </Link>

      {/* Hover preview — portaled + fixed so it never gets clipped by scroll rows */}
      {preview && open && pos && typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed z-[100]"
            style={{ left: pos.left, top: pos.top, width: PREVIEW_WIDTH }}
            onMouseEnter={cancelClose}
            onMouseLeave={closeSoon}
          >
            <div className="overflow-hidden rounded-lg bg-elevated shadow-[var(--shadow-card)] animate-in fade-in zoom-in-95 duration-150">
              <div className="relative aspect-video">
                <MovieArtwork src={t.hero} fallbackSrc={t.cover} alt="" className="size-full object-cover" />
                {previewSrc && <video
                  ref={videoRef}
                  loop
                  playsInline
                  muted
                  className="absolute inset-0 size-full object-cover"
                />}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{ background: "linear-gradient(180deg, transparent 20%, oklch(0 0 0 / 0.85) 100%)" }}
                />
                <button
                  aria-label={muted ? "Unmute preview" : "Mute preview"}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setMuted((m) => !m);
                  }}
                  className="absolute top-3 right-3 size-11 grid place-items-center rounded-full bg-background/80 hover:bg-background/90 transition"
                >
                  {muted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
                </button>
                <div className="absolute inset-x-3 bottom-3 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Link
                      to="/movies/$titleId"
                      params={{ titleId: t.id }}
                      className="size-11 grid place-items-center rounded-full bg-foreground text-background hover:bg-foreground/90 transition"
                      aria-label="Play"
                    >
                      <Play className="size-5 fill-current ml-0.5" />
                    </Link>
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        toggle(t.id);
                      }}
                      className={`size-11 grid place-items-center rounded-full border transition ${
                        inList ? "bg-foreground text-background border-foreground" : "bg-background/60 border-foreground/20 hover:bg-background/80"
                      }`}
                      aria-label={inList ? "Remove from My List" : "Add to My List"}
                    >
                      {inList ? <Check className="size-4" /> : <Plus className="size-4" />}
                    </button>
                    <ShareMenu title={t.title} path={`/movies/${t.id}`} image={t.hero || t.cover} />
                  </div>
                  <Link
                    to="/movies/$titleId"
                    params={{ titleId: t.id }}
                    className="size-11 grid place-items-center rounded-full bg-background/60 border border-foreground/20 hover:bg-background/80 transition"
                    aria-label="More info"
                  >
                    <Info className="size-4" />
                  </Link>
                </div>
              </div>
              <div className="p-3">
                <div className="text-sm font-semibold leading-tight line-clamp-1">{name}</div>
                <div className="mt-1 flex items-center gap-2 text-xs text-secondary-foreground">
                  <span className="px-1.5 py-0.5 rounded border border-border">{t.rating}</span>
                  <span>{t.year}</span>
                  <span>·</span>
                  <span>{t.duration}</span>
                </div>
                <p className="mt-2 text-xs text-[color:var(--secondary-foreground)] line-clamp-3">{t.synopsis}</p>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

/**
 * Tall poster from whatever artwork exists. True portrait art fills the frame; wide or square art is
 * shown whole at the top and its own softened colours carry down behind the title, so nothing is cut off.
 */
function PosterArt({ t, name, tall, onTall }: { t: Title; name: string; tall: boolean; onTall: (tall: boolean) => void }) {
  return (
    <>
      {!tall && <MovieArtwork src={t.cover} fallbackSrc={t.hero} alt="" aria-hidden="true" loading="lazy" className="poster-backdrop absolute inset-0 size-full object-cover" />}
      <MovieArtwork
        src={t.cover}
        fallbackSrc={t.hero}
        alt=""
        loading="lazy"
        onLoad={(e) => onTall(e.currentTarget.naturalHeight > e.currentTarget.naturalWidth * 1.2)}
        className={tall ? "absolute inset-0 size-full object-cover" : "poster-still absolute inset-x-0 top-0 w-full"}
      />
      {!tall && <span aria-hidden="true" className="poster-title absolute inset-x-0 bottom-0 line-clamp-3 p-3 sm:p-4">{name}</span>}
    </>
  );
}
