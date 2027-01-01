import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { money, planName, subscriptionQuery, type BillingOrder } from "@/lib/billing";
import { Button } from "@/components/ui/button";

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const STATE: Record<BillingOrder["status"], string> = { submitted: "Being checked", paid: "Paid", refunded: "Refunded", declined: "Not confirmed" };

/** Account → Subscription: the plan, when it ends, and every payment. */
export function SubscriptionPanel() {
  const { user } = useAuth();
  const mine = useQuery(subscriptionQuery(user?.id ?? null));
  if (mine.isPending) return <p className="text-muted-foreground">Loading your plan…</p>;
  if (mine.isError) return <div><p>Your plan didn't load.</p><Button variant="outline" className="mt-3 h-11" onClick={() => void mine.refetch()}>Try again</Button></div>;
  const { plan, planId, endsAt, orders } = mine.data;
  return (
    <div className="space-y-8">
      <div>
        <p className="text-xl font-semibold">{plan === "paid" ? `Lettflix plan${planId ? `, ${planName(planId).toLowerCase()}` : ""}` : plan === "trial" ? "Free trial" : plan === "staff" ? "Lettflix team" : "Free"}</p>
        <p className="mt-1 text-secondary-foreground">
          {plan === "staff" ? "Your Lettflix role opens everything Premium on Lettflix and LETT Music. You don't need a plan." : plan !== "none" && endsAt ? `Everything Premium on Lettflix and LETT Music is open until ${when(endsAt)}.` : endsAt ? `Your last plan ended on ${when(endsAt)}.` : "You're watching everything that is free."}
          {plan === "paid" && " It does not renew by itself."}
        </p>
        {plan !== "staff" && <Button asChild className="mt-4 h-11"><Link to="/pricing">{plan === "paid" ? "Add time" : "See plans"}</Link></Button>}
      </div>
      <section>
        <h3 className="font-semibold">Payments</h3>
        {!orders.length ? <p className="mt-2 text-sm text-muted-foreground">No payments yet.</p> : (
          <ul className="mt-2 divide-y divide-border">
            {orders.map((o) => (
              <li key={o.id} className="py-3 text-sm">
                <div className="flex flex-wrap justify-between gap-x-4 gap-y-1"><span className="font-medium">{planName(o.plan_id)}, {money(o.amount_minor, o.currency)}</span><span>{STATE[o.status]}</span></div>
                <p className="mt-0.5 text-muted-foreground">{day(o.created_at)}{o.status === "paid" && o.period_start && o.period_end ? `, covers ${day(o.period_start)} to ${day(o.period_end)}` : ""}. Receipt <span data-allow-copy>{o.reference}</span></p>
                {o.decline_reason && <p className="mt-1">Reason: {o.decline_reason}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
