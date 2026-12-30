import { useEffect, useRef, useState } from "react";
import { Settings2, Check } from "lucide-react";
import type { HlsController } from "@/hooks/use-hls";

/**
 * Rendition picker for adaptive streams. Only qualities the source actually
 * advertises are listed; Auto is always the default.
 */
export function QualityMenu({
  controller,
  className,
}: {
  controller: HlsController;
  className?: string;
}) {
  const { levels, selected, active, setLevel, native } = controller;
  const [open, setOpen] = useState(false);
  const [idle, setIdle] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const idleTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  // Follow the native controls: hover-driven with a mouse, activity/idle-driven on touch.
  useEffect(() => {
    const frame = ref.current?.closest("[data-protected-player]");
    if (!frame) return;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const show = () => {
      setIdle(false);
      window.clearTimeout(idleTimer.current);
    };
    const wake = () => {
      show();
      if (!open && !finePointer) idleTimer.current = window.setTimeout(() => setIdle(true), 3000);
    };
    const leave = () => {
      if (finePointer && !open) {
        window.clearTimeout(idleTimer.current);
        setIdle(true);
      }
    };
    if (finePointer) setIdle(!frame.matches(":hover"));
    else wake();
    frame.addEventListener("pointerenter", wake);
    frame.addEventListener("pointermove", wake);
    frame.addEventListener("pointerdown", wake);
    frame.addEventListener("keydown", wake);
    frame.addEventListener("pointerleave", leave);
    return () => {
      window.clearTimeout(idleTimer.current);
      frame.removeEventListener("pointerenter", wake);
      frame.removeEventListener("pointermove", wake);
      frame.removeEventListener("pointerdown", wake);
      frame.removeEventListener("keydown", wake);
      frame.removeEventListener("pointerleave", leave);
    };
  }, [open, native, levels.length]);

  if (native) return null; // Safari/iOS handles ABR natively — no rendition list is exposed.
  if (levels.length < 1) return null;

  const activeLabel = levels.find((l) => l.index === active)?.label;
  const selectedLabel = selected === -1 ? null : levels.find((l) => l.index === selected)?.label;
  const current = selectedLabel ?? (activeLabel ? `Auto · ${activeLabel}` : "Auto");
  const label = `Video quality: ${current}`;

  return (
    <div
      ref={ref}
      data-quality-control
      data-idle={idle && !open ? "" : undefined}
      className={`relative ${className ?? ""}`}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="size-9 rounded-md text-white grid place-items-center hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
        aria-label={label}
        title={label}
        aria-expanded={open}
      >
        <Settings2 className="size-[12.8px]" />
      </button>
      {open && (
        <div className="absolute right-0 bottom-11 min-w-[170px] rounded-lg border border-white/15 bg-black/95 backdrop-blur p-1 shadow-xl z-30">
          <div className="px-3 py-1.5 text-[10px] uppercase tracking-wider text-white/45">
            Quality
          </div>
          <MenuItem
            label={activeLabel ? `Auto (${activeLabel})` : "Auto"}
            checked={selected === -1}
            onClick={() => {
              setLevel(-1);
              setOpen(false);
            }}
          />
          {levels.map((l) => (
            <MenuItem
              key={l.index}
              label={l.label}
              checked={selected === l.index}
              onClick={() => {
                setLevel(l.index);
                setOpen(false);
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function MenuItem({
  label,
  checked,
  onClick,
}: {
  label: string;
  checked: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center justify-between gap-3 px-3 h-8 rounded text-[12px] text-white/90 hover:bg-white/10"
    >
      {label}
      {checked && <Check className="size-3.5 text-live-bright" />}
    </button>
  );
}
