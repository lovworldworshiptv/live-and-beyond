import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const beginProofUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ type: z.enum(["image/jpeg", "image/png", "image/webp"]) }).parse(d))
  .handler(async ({ data, context }) => { const { startProof } = await import("./billing.server"); return startProof(context.userId, data.type); });

export const sendEspeesPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ planId: z.enum(["monthly", "half_yearly", "yearly"]), name: z.string().trim().min(2).max(120), kingschat: z.string().trim().max(80), path: z.string().max(200) }).parse(d))
  .handler(async ({ data, context }) => { const { submitEspees } = await import("./billing.server"); return submitEspees(context.userId, data); });

export const openPaymentProof = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ orderId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => { setResponseHeader("Cache-Control", "private, no-store"); const { proofLink } = await import("./billing.server"); return proofLink(data.orderId, context.userId); });
