/** Counts only the published catalogue delivered to the viewer. */
export function publishedChannelMeta(count: number, loading: boolean): string {
  return loading || count < 1 ? "" : `${count} published ${count === 1 ? "channel" : "channels"}`;
}

/** Horizontal gestures must dominate vertical movement, so page scrolling stays natural. */
export function heroSwipeStep(dx: number, dy: number): number {
  return Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.5 ? (dx < 0 ? 1 : -1) : 0;
}