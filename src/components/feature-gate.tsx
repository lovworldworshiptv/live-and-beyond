import type { ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { featureForPath, isFeatureEnabled, useFeatureFlags } from "@/lib/feature-flags";
import { BrandLoader } from "@/components/brand-loader";
import { useAuth } from "@/hooks/use-auth";

/** Blocks direct visits to sections an admin has switched off. Staff keep access to preview their own side. */
export function FeatureGate({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { flags, loaded } = useFeatureFlags();
  const { isLettflixStaff, isMusicStaff, loading } = useAuth();
  const key = featureForPath(pathname);
  if (!key || isFeatureEnabled(flags, key) || (key === "music" ? isMusicStaff : isLettflixStaff)) return <>{children}</>;
  // Artists apply and prepare their work before launch; these pages check access themselves.
  if (key === "music" && /^\/music\/(join|artist-admin)\/?$/.test(pathname)) return <>{children}</>;
  if (key === "music" && (!loaded || loading)) return <BrandLoader label="Opening LETT Music" />;
  return (
    <main className="min-h-[70dvh] grid place-items-center px-6 text-center">
      <div className="max-w-md">
        <h1 className="text-2xl font-semibold">Temporarily unavailable</h1>
        <p className="mt-2 text-sm text-muted-foreground">This part of Lettflix is switched off right now. Please check back later.</p>
        <Link to="/" className="mt-6 inline-flex h-10 items-center rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground">Back to home</Link>
      </div>
    </main>
  );
}
