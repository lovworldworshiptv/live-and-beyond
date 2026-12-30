import { createWorkflow } from "@lovable.dev/workflows-sdk";

/** Access ends by the clock, not by this job; it only sends reminders and closes abandoned payments. */
export const subscriptionCare = createWorkflow({
  id: "subscription-care",
  version: "v1",
  description: "Reminds subscribers before their plan ends and tells them when it has ended.",
}).handler(async (ctx) => {
  await ctx.step("remind-and-close", async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("billing_housekeeping");
    if (error) throw new Error(error.message);
    return data;
  }, { retry: { maxAttempts: 3, backoff: "exponential", baseMs: 1000 }, meta: { title: "Send plan reminders", description: "Reminds people 7 days and 1 day before their plan ends." } });
});
