/** What someone pays for now. A trial opens everything Premium. */
export type ViewerPlan = "none" | "trial" | "paid";

/** The single rule for who watches a channel's live stream. An unknown access value counts as premium. */
export function canWatchChannel(userId: string | null, access: string | null, plan: ViewerPlan): boolean {
  return access === "free" || (userId !== null && plan !== "none");
}
