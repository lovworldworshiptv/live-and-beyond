import { Link, useLocation } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { offerQuery, subscriptionQuery } from "@/lib/billing";
import { isPremiumSource, openPremiumSource } from "@/lib/premium-source";
import { Button } from "@/components/ui/button";

/** Turns a locked address into the real one for people who may watch. Free addresses pass straight through. */
export function usePremiumSource(src: string | null | undefined) {
  const { user, loading } = useAuth();
  const locked = isPremiumSource(src);
  const opened = useQuery({
    queryKey: ["billing", "source", src, user?.id ?? null], meta: { persist: false }, enabled: locked && !loading, staleTime: 10 * 60_000, retry: 1,
    queryFn: () => openPremiumSource(src!),
  });
  if (!locked) return { src: src ?? undefined, state: "open" as const };
  if (opened.isError) return { src: undefined, state: "failed" as const, retry: () => void opened.refetch() };
  if (!opened.data) return { src: undefined, state: "loading" as const };
  return opened.data.ok ? { src: opened.data.url, state: "open" as const } : { src: undefined, state: "locked" as const };
}

export function usePlanOffer() {
  const { user } = useAuth();
  const offer = useQuery(offerQuery(user?.id ?? null)), mine = useQuery(subscriptionQuery(user?.id ?? null));
  return { user, offer: offer.data, mine: mine.data };
}

/** Fills a player frame when someone needs a plan. */
export function PremiumGate({ what }: { what: string }) {
  const { user, offer, mine } = usePlanOffer();
  const path = useLocation({ select: (l) => l.href });
  const trial = !!offer && !mine?.trialUsed && mine?.plan !== "paid";
  return (
    <div role="group" aria-label="Premium" className="absolute inset-0 z-20 grid place-items-center overflow-y-auto bg-background/85 p-4 text-center">
      <div className="max-w-md">
        <Lock className="mx-auto hidden size-7 sm:block" aria-hidden="true" />
        <h2 className="text-lg font-semibold sm:mt-3 sm:text-2xl">This {what} is Premium</h2>
        <p className="mt-1.5 text-sm text-secondary-foreground sm:text-base">{trial ? `Try everything Premium free for ${offer.trialDays} days. No payment needed.` : "Choose a Lettflix plan to play it."}</p>
        <div className="cta-row mt-4 flex flex-wrap justify-center gap-3">
          <Button asChild className="h-11 px-6"><Link to="/pricing">{trial ? "Start free trial" : "See plans"}</Link></Button>
          {!user && <Button asChild variant="secondary" className="h-11 px-6"><Link to="/auth" search={{ redirect: path }}>Sign in</Link></Button>}
        </div>
      </div>
    </div>
  );
}

export function PremiumLabel() { return <span className="rounded-sm bg-background/85 px-2 py-1 text-xs font-semibold text-foreground">Premium</span>; }
