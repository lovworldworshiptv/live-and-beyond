import { useEffect, useRef, useState } from "react";

/** The pill behind the current page's name; it glides to the next one when the page changes. */
export function NavHighlight({ active, count }: { active: number; count: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<{ left: number; width: number } | null>(null);
  useEffect(() => {
    const track = ref.current?.parentElement;
    const measure = () => {
      const item = track?.querySelector<HTMLElement>(`[data-nav-item="${active}"]`);
      setBox(item ? { left: item.offsetLeft, width: item.offsetWidth } : null);
    };
    measure();
    if (!track) return;
    // Late fonts, admin menu edits and wider screens all resize the track.
    const watch = new ResizeObserver(measure);
    watch.observe(track);
    return () => watch.disconnect();
  }, [active, count]);
  return <span ref={ref} data-ready={box ? "" : undefined} aria-hidden="true" className={`absolute inset-y-1 left-0 rounded-full bg-foreground/15 transition-[translate,width] duration-300 ease-out motion-reduce:transition-none ${box ? "" : "hidden"}`} style={box ? { width: box.width, translate: `${box.left}px 0` } : undefined} />;
}
