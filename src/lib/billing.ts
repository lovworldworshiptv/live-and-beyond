import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

/** One Lettflix subscription covers everything Premium on Lettflix and LETT Music. */
const planId = z.enum(["monthly", "half_yearly", "yearly"]);
export type PlanId = z.infer<typeof planId>;
const plan = z.object({ id: planId, months: z.number(), esp: z.number() });
export type BillingPlan = z.infer<typeof plan>;

const offer = z.object({
  open: z.boolean(), preview: z.boolean(), espees: z.boolean(), trialDays: z.number(), plans: z.array(plan),
  wallet: z.object({ username: z.string(), address: z.string() }).nullable(),
  premium: z.object({ channels: z.boolean(), titles: z.array(z.string()), radio: z.boolean(), music: z.boolean() }),
});
export type BillingOffer = z.infer<typeof offer>;

const order = z.object({
  id: z.string(), reference: z.string(), plan_id: planId, provider: z.string(), amount_minor: z.number(), currency: z.string(), status: z.enum(["submitted", "paid", "refunded", "declined"]),
  created_at: z.string(), paid_at: z.string().nullable(), period_start: z.string().nullable(), period_end: z.string().nullable(), decline_reason: z.string().nullable(), payer_name: z.string().nullable(),
});
export type BillingOrder = z.infer<typeof order>;
const mine = z.object({ plan: z.enum(["none", "trial", "paid"]), planId: planId.nullable(), source: z.string().nullable(), endsAt: z.string().nullable(), trialUsed: z.boolean(), orders: z.array(order), staff: z.boolean().default(false) })
  .transform(({ staff, ...m }) => ({ ...m, plan: staff ? ("staff" as const) : m.plan }));
export type MySubscription = z.infer<typeof mine>;

const overview = z.object({ open: z.boolean(), espees: z.boolean(), username: z.string().nullable(), wallet: z.string().nullable(), trialDays: z.number(), plans: z.array(plan), paid: z.number(), trial: z.number(), waiting: z.number() });
export type BillingOverview = z.infer<typeof overview>;

export const PLAN_NAMES: Record<PlanId, string> = { monthly: "Monthly", half_yearly: "6 months", yearly: "1 year" };
export const planName = (id: string) => PLAN_NAMES[id as PlanId] ?? id;
export function money(minor: number, currency: string): string {
  const amount = Number.isInteger(minor / 100) ? String(minor / 100) : (minor / 100).toFixed(2);
  return currency === "ESP" ? `${amount} Espees` : currency === "USD" ? `$${amount}` : `${amount} ${currency}`;
}

const TITLE_KINDS: [string, string][] = [["movie", "movies"], ["series", "series"], ["podcast", "podcasts"], ["documentary", "documentaries"], ["music", "music videos"]];
/** What needs a plan at this moment, read from what admins chose, never a fixed list. */
export function premiumParts({ channels, titles, radio, music }: BillingOffer["premium"]): string[] {
  return [
    ...(channels ? ["Premium live channels"] : []),
    ...TITLE_KINDS.filter(([kind]) => titles.includes(kind)).map(([, name]) => `Premium ${name}`),
    ...(radio ? ["Premium live radio"] : []),
    ...(music ? ["Every LETT Music song in full, with lyrics"] : []),
  ];
}

export const offerQuery = (userId: string | null) => queryOptions({
  queryKey: ["billing", "offer", userId], meta: { persist: false }, staleTime: 60_000,
  queryFn: async (): Promise<BillingOffer> => {
    const { data, error } = await supabase.rpc("billing_offer");
    if (error) throw new Error(error.message);
    return offer.parse(data);
  },
});
export const subscriptionQuery = (userId: string | null) => queryOptions({
  queryKey: ["billing", "mine", userId], meta: { persist: false }, enabled: !!userId, staleTime: 30_000,
  queryFn: async (): Promise<MySubscription> => {
    const { data, error } = await supabase.rpc("billing_mine");
    if (error) throw new Error(error.message);
    return mine.parse(data);
  },
});
export const overviewQuery = queryOptions({
  queryKey: ["billing", "admin"], meta: { persist: false },
  queryFn: async (): Promise<BillingOverview> => {
    const { data, error } = await supabase.rpc("billing_admin_overview");
    if (error) throw new Error(error.message);
    return overview.parse(data);
  },
});

export const PROOF_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
export type ProofType = keyof typeof PROOF_TYPES;
export const MAX_PROOF_BYTES = 10 * 1024 * 1024;
export const isProofType = (type: string): type is ProofType => type in PROOF_TYPES;
