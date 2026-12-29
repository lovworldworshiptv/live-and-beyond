import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/hooks/use-auth";
import { CreatorApprovalWatcher } from "@/components/creator-approval-watcher";
import { RadioPlayerProvider } from "@/components/radio-player";
import { MusicPlayerProvider } from "@/components/music/music-player";
import { MusicPlayerUi } from "@/components/music/player-ui";
import { NetworkWatcher } from "@/components/network-watcher";
import { ContentProtection } from "@/components/content-protection";
import { AdaptiveControls } from "@/components/adaptive-controls";
import { RouteProgress } from "@/components/brand-loader";
import { NotificationPopup } from "@/components/notification-popup";
import { ReminderWatcher } from "@/components/reminder-watcher";
import { PlaceSwitchNotice } from "@/components/place-switch-notice";
import { FeatureGate } from "@/components/feature-gate";
import { useViewerProfiles } from "@/lib/viewer-profiles";
import { isKidsViewerPath } from "@/lib/viewer-content";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error instanceof Error ? error : new Error(String(error)), { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Lettflix — LoveWorld Entertainment Flix" },
      { name: "description", content: "Lettflix unifies live television, radio, podcasts and on-demand entertainment into a single premium subscription." },
      { name: "author", content: "Lettflix" },
      { property: "og:title", content: "Lettflix — LoveWorld Entertainment Flix" },
      { property: "og:description", content: "The next-generation digital television ecosystem. Live channels, radio, podcasts and premium video on demand." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#111315" },
      { name: "apple-mobile-web-app-title", content: "Lettflix" },
    ],
    links: [
      { rel: "icon", type: "image/png", sizes: "64x64", href: "/favicon.png" },
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32.png" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/site.webmanifest" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Oswald:wght@600;700&family=Sora:wght@400;500;600;700;800&family=Inter:wght@400;500;600;700&display=swap",
      },
      { rel: "stylesheet", href: appCss },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function ViewerProfileGate({ children }: { children: ReactNode }) {
  const { active } = useViewerProfiles();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  if (!active?.kids || isKidsViewerPath(pathname)) return children;
  return <main className="grid min-h-screen place-items-center bg-background px-6 text-center text-foreground">
    <div className="max-w-md"><p className="text-sm font-medium text-secondary-foreground">Kids profile</p><h1 className="mt-3 text-3xl font-bold">This area isn't available for {active.name}</h1><p className="mt-3 text-sm text-muted-foreground">Kids profiles can open only content categorized Kids or Children.</p><div className="mt-6 flex flex-wrap justify-center gap-3"><Link to="/" className="inline-flex h-11 items-center rounded-md bg-primary px-5 font-semibold text-primary-foreground">Kids home</Link><Link to="/profiles" className="inline-flex h-11 items-center rounded-md border border-border px-5 font-semibold">Switch profile</Link></div></div>
  </main>;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const navigating = useRouterState({ select: (s) => s.status === "pending" || s.isLoading });

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RadioPlayerProvider>
          <MusicPlayerProvider>
          <RouteProgress active={navigating} />
          {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
          <FeatureGate><ViewerProfileGate><Outlet /></ViewerProfileGate></FeatureGate>
          <MusicPlayerUi />
          <CreatorApprovalWatcher />
          <NetworkWatcher />
          <ContentProtection />
          <AdaptiveControls />
          <NotificationPopup />
          <PlaceSwitchNotice />
          <ReminderWatcher />
          <Toaster position="bottom-right" theme="dark" richColors className="feedback-toaster" />
          </MusicPlayerProvider>
        </RadioPlayerProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
