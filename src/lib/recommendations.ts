import type { Title } from "./catalog";
import type { ProgressEntry } from "./personal";

/** Rank from this viewing profile's real likes and playback, never card opens. */
export function selectPersonalRecommendations(
  titles: Title[],
  progress: ProgressEntry[],
  likedIds: string[],
  limit = 12,
): Title[] {
  const byId = new Map(titles.map((title) => [title.id, title]));
  const categoryScores = new Map<string, number>();
  const kindScores = new Map<string, number>();
  const started = new Set<string>();
  const liked = new Set(likedIds.filter((id) => byId.has(id)));
  let signals = 0;

  const boost = (title: Title, categoryWeight: number, kindWeight: number) => {
    signals += 1;
    if (title.category) categoryScores.set(title.category, (categoryScores.get(title.category) ?? 0) + categoryWeight);
    kindScores.set(title.kind, (kindScores.get(title.kind) ?? 0) + kindWeight);
  };

  likedIds.forEach((id) => {
    const title = byId.get(id);
    if (title) boost(title, 12, 5);
  });
  progress.forEach((entry) => {
    const title = byId.get(entry.titleId);
    if (!title || entry.positionPct <= 0) return;
    boost(title, 7, 3);
    started.add(title.id);
  });

  if (!signals) return [];
  return titles
    .map((title, index) => ({
      title,
      index,
      score: (categoryScores.get(title.category) ?? 0) + (kindScores.get(title.kind) ?? 0),
    }))
    .filter(({ title, score }) => score > 0 && !liked.has(title.id) && !started.has(title.id))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map(({ title }) => title);
}
