/** What someone pays for now. A trial opens songs, but a premium channel asks for a paid plan. */
export type ViewerPlan = "none" | "trial" | "paid";

/** The single rule for who watches a channel's live stream. An unknown access value counts as premium. */
export function canWatchChannel(userId: string | null, access: string | null, plan: ViewerPlan): boolean {
  return access === "free" || (userId !== null && plan === "paid");
}
