import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { money, PLAN_NAMES, type BillingPlan } from "@/lib/billing";
import { Button } from "@/components/ui/button";
import { EspeesCheckout } from "./espees-checkout";
import { usePlanOffer } from "./premium-gate";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** The three lengths of the one plan, plus the free trial. */
export function PlanPicker() {
  const { user, offer, mine } = usePlanOffer();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [chosen, setChosen] = useState<BillingPlan | null>(null);
  const [busy, setBusy] = useState(false);
  if (!offer || !(offer.open || offer.preview)) return null;
  const waiting = mine?.orders.find((o) => o.status === "submitted");
  const signIn = () => void navigate({ to: "/auth", search: { redirect: "/pricing" } });
  const trialOpen = !user || (!!mine && !mine.trialUsed && mine.plan === "none");

  async function startTrial() {
    if (!user) { signIn(); return; }
    setBusy(true);
    const { data, error } = await supabase.rpc("billing_start_trial");
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Your free trial has started", { description: data ? `Everything Premium is open until ${day(data)}.` : undefined });
    await client.invalidateQueries({ queryKey: ["billing"] });
    await client.invalidateQueries({ queryKey: ["music"] });
  }
  return (
    <div>
      <ul className="divide-y divide-border">
        {offer.plans.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0">
            <div><p className="font-semibold">{PLAN_NAMES[p.id]}</p><p className="text-2xl font-bold">{money(p.esp, "ESP")}</p></div>
            <Button className="h-11 px-6" variant={p.id === "monthly" ? "default" : "secondary"} disabled={!!waiting || !offer.wallet} onClick={() => (user ? setChosen(p) : signIn())}>{mine?.plan === "paid" ? "Add time" : "Choose"}<span className="sr-only"> {PLAN_NAMES[p.id]}</span></Button>
          </li>
        ))}
      </ul>
      {waiting && <p role="status" className="mt-2 rounded-md bg-elevated px-4 py-3 text-sm">We're checking your {money(waiting.amount_minor, waiting.currency)} payment. You'll get a notification when your plan starts.</p>}
      {!offer.wallet && <p className="mt-2 text-sm text-muted-foreground">Espees payments aren't switched on yet.</p>}
      {trialOpen && <div className="mt-4 border-t border-border pt-5"><Button variant="outline" className="h-12 w-full" disabled={busy} onClick={() => void startTrial()}>{busy && <Loader2 className="animate-spin" />}Start {offer.trialDays}-day free trial</Button><p className="mt-2 text-sm text-muted-foreground">No payment needed. It ends by itself and can be used once.</p></div>}
      {chosen && offer.wallet && <EspeesCheckout plan={chosen} wallet={offer.wallet} onClose={() => setChosen(null)} />}
    </div>
  );
}
