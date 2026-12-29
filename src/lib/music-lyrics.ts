export type TimedLine = { at: number; text: string };

/** Reads an LRC file, or null when it has no timings. */
export function parseLrc(source: string): TimedLine[] | null {
  const offset = Number(/\[offset:\s*([+-]?\d+)\]/i.exec(source)?.[1] ?? 0) / 1000;
  const lines = source.split(/\r?\n/).flatMap((row) => {
    const stamps = [...row.matchAll(/\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/g)];
    const text = row.replace(/\[[^\]]*\]/g, "").replace(/<\d[^>]*>/g, "").trim();
    return stamps.map((m) => ({ at: Math.max(0, Number(m[1]) * 60 + Number(m[2]!.replace(":", ".")) - offset), text }));
  });
  return lines.length ? lines.sort((a, b) => a.at - b.at) : null;
}
export const plainLines = (text: string) => text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
/** Index of the line being sung, or -1 before the first. */
export function lineAt(lines: TimedLine[], time: number): number {
  let low = 0, high = lines.length;
  while (low < high) { const mid = (low + high) >> 1; if (lines[mid]!.at <= time + 0.05) low = mid + 1; else high = mid; }
  return low - 1;
}
export function readTimed(value: unknown): TimedLine[] | null {
  if (!Array.isArray(value)) return null;
  const lines = value.filter((l): l is TimedLine => !!l && typeof l === "object" && typeof (l as TimedLine).at === "number" && typeof (l as TimedLine).text === "string");
  return lines.length ? lines : null;
}
