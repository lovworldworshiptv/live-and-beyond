import { createHash } from "node:crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { ViewerPlan } from "./channel-watch";
import { MAX_PROOF_BYTES, PROOF_TYPES, type PlanId, type ProofType } from "./billing";

const proofs = () => supabaseAdmin.storage.from("payment-proofs");

/** The one answer to "what does this person have right now". It fails closed. */
export async function viewerPlan(userId: string): Promise<ViewerPlan> {
  const { data, error } = await supabaseAdmin.rpc("viewer_plan", { _user_id: userId });
  if (error) { console.error("plan lookup", error); return "none"; }
  return data === "paid" || data === "trial" || data === "staff" ? data : "none";
}

export async function premiumAddress(kind: "title" | "radio" | "asset", id: string, userId: string) {
  const { data, error } = await supabaseAdmin.rpc("premium_address", { _kind: kind, _item_id: id, _user_id: userId });
  if (error) { console.error("premium address", error); return null; }
  return data?.[0] ?? null;
}

export async function startProof(userId: string, type: ProofType) {
  const path = `${userId}/${crypto.randomUUID()}.${PROOF_TYPES[type]}`;
  const { data, error } = await proofs().createSignedUploadUrl(path);
  if (error) throw new Error("The upload could not start. Try again.");
  return { path, url: data.signedUrl };
}

/** True when the first bytes are really a JPG, PNG or WebP picture. */
export function looksLikePicture(b: Uint8Array): boolean {
  const text = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  return (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) || text(1, 4) === "PNG" || (text(0, 4) === "RIFF" && text(8, 12) === "WEBP");
}

export async function submitEspees(userId: string, input: { planId: PlanId; name: string; kingschat: string; path: string }) {
  if (!input.path.startsWith(`${userId}/`) || input.path.includes("..")) return { ok: false as const, message: "Add your proof of payment again." };
  const { data: file } = await proofs().download(input.path);
  const bytes = file && file.size <= MAX_PROOF_BYTES ? new Uint8Array(await file.arrayBuffer()) : null;
  if (!bytes || !looksLikePicture(bytes)) { await proofs().remove([input.path]); return { ok: false as const, message: "Your proof must be a JPG, PNG or WebP picture up to 10 MB." }; }
  const { error } = await supabaseAdmin.rpc("billing_submit_espees", { _user_id: userId, _plan_id: input.planId, _name: input.name, _kingschat: input.kingschat, _proof_path: input.path, _proof_hash: createHash("sha256").update(bytes).digest("hex") });
  if (!error) return { ok: true as const };
  await proofs().remove([input.path]);
  // P0001 is a rule we wrote in plain words; anything else is a fault.
  if (error.code !== "P0001") console.error("espees submit", error);
  return { ok: false as const, message: error.code === "P0001" ? error.message : "Your payment was not sent. Try again." };
}

export async function proofLink(orderId: string, adminId: string) {
  const { data: allowed } = await supabaseAdmin.rpc("has_role", { _user_id: adminId, _role: "admin" });
  if (allowed !== true) throw new Error("Only the overall admin can open this.");
  const { data } = await supabaseAdmin.from("billing_orders").select("proof_path").eq("id", orderId).maybeSingle();
  if (!data?.proof_path) return { url: null };
  const { data: link } = await proofs().createSignedUrl(data.proof_path, 300);
  return { url: link?.signedUrl ?? null };
}

/** Stops access and renewals and removes proof pictures. The amounts stay for the accounts. */
export async function forgetBilling(userId: string): Promise<string | null> {
  const { data: files } = await proofs().list(userId, { limit: 1000 });
  if (files?.length) { const { error } = await proofs().remove(files.map((f) => `${userId}/${f.name}`)); if (error) return `payment-proofs: ${error.message}`; }
  const { error } = await supabaseAdmin.rpc("billing_forget_user", { _user_id: userId });
  return error ? `billing: ${error.message}` : null;
}
