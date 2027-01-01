/** What someone has now. A trial opens everything Premium, and so does a Lettflix admin or editor role ("staff"). Only "paid" earns artists money. */
export type ViewerPlan = "none" | "trial" | "staff" | "paid";

/** The single rule for who watches a channel's live stream. An unknown access value counts as premium. */
export function canWatchChannel(userId: string | null, access: string | null, plan: ViewerPlan): boolean {
  return access === "free" || (userId !== null && plan !== "none");
}
