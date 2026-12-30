import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { beginProofUpload, sendEspeesPayment } from "@/lib/billing.functions";
import { isProofType, MAX_PROOF_BYTES, money, PLAN_NAMES, type BillingOffer, type BillingPlan } from "@/lib/billing";
import { sendFile } from "@/lib/music-upload";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

function CopyRow({ label, value }: { label: string; value: string }) {
  const copy = async () => { try { await navigator.clipboard.writeText(value); toast.success(`${label} copied`); } catch { toast.error("Couldn't copy. Press and hold to copy it."); } };
  return <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><div className="min-w-0"><p className="text-xs text-muted-foreground">{label}</p><p data-allow-copy className="break-all text-sm font-medium">{value}</p></div><Button type="button" variant="outline" size="icon" className="size-11" aria-label={`Copy ${label.toLowerCase()}`} onClick={() => void copy()}><Copy /></Button></div>;
}

/** Pay the wallet, then send proof. An admin checks it before access starts. */
export function EspeesCheckout({ plan, wallet, onClose }: { plan: BillingPlan; wallet: NonNullable<BillingOffer["wallet"]>; onClose: () => void }) {
  const begin = useServerFn(beginProofUpload), send = useServerFn(sendEspeesPayment);
  const client = useQueryClient();
  const [name, setName] = useState(""), [kingschat, setKingschat] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [step, setStep] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function submit() {
    if (!file) { setProblem("Add your proof of payment."); return; }
    if (!isProofType(file.type) || file.size > MAX_PROOF_BYTES) { setProblem("Use a JPG, PNG or WebP picture up to 10 MB."); return; }
    setProblem(null); setStep("Sending your proof");
    try {
      const upload = await begin({ data: { type: file.type } });
      await sendFile(upload.url, file, file.type, (done) => setStep(`Sending your proof · ${Math.round(done * 100)}%`));
      const result = await send({ data: { planId: plan.id, name, kingschat, path: upload.path } });
      if (!result.ok) { setProblem(result.message); return; }
      toast.success("Payment sent for checking", { description: "We'll tell you in your notifications when your plan starts." });
      await client.invalidateQueries({ queryKey: ["billing"] });
      onClose();
    } catch (e) { setProblem(e instanceof Error && e.message.length < 120 ? e.message : "Your payment was not sent. Try again."); }
    finally { setStep(null); }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !step) onClose(); }}>
      <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto">
        <DialogHeader className="text-left"><DialogTitle>{PLAN_NAMES[plan.id]}: {money(plan.esp, "ESP")}</DialogTitle><DialogDescription>Send the exact amount from your Espees wallet, then add a picture of the confirmation here.</DialogDescription></DialogHeader>
        <div className="space-y-3 rounded-lg bg-surface p-4"><CopyRow label="Espees username" value={wallet.username} /><CopyRow label="Wallet address" value={wallet.address} /></div>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          <label className="block text-sm font-medium">Full name on the payment<Input required minLength={2} maxLength={120} autoComplete="name" className="mt-1.5 h-11" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="block text-sm font-medium">KingsChat username (optional)<Input maxLength={80} className="mt-1.5 h-11" value={kingschat} onChange={(e) => setKingschat(e.target.value)} /></label>
          <label className="block text-sm font-medium">Proof of payment<input type="file" accept="image/jpeg,image/png,image/webp" className="mt-1.5 block min-h-11 w-full text-sm file:mr-3 file:h-11 file:rounded-md file:border file:border-border file:bg-elevated file:px-3 file:text-foreground" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setProblem(null); }} /></label>
          {problem && <p role="alert" className="rounded-md border border-destructive/60 px-3 py-2 text-sm">{problem}</p>}
          <Button type="submit" className="h-12 w-full" disabled={!!step}>{step ? <><Loader2 className="animate-spin" />{step}</> : "Send for checking"}</Button>
          <p className="text-xs text-muted-foreground">Your plan starts once we've confirmed the payment. It does not renew by itself.</p>
        </form>
      </DialogContent>
    </Dialog>
  );
}
