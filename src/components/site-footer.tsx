import { Link } from "@tanstack/react-router";
import logo from "@/assets/lettflix-logo.png.asset.json";
import { useCmsSetting } from "@/lib/cms-catalog";
import { useFeatureFlags, isPathEnabled } from "@/lib/feature-flags";
import { defaultFooter, type FooterConfig } from "@/lib/homepage-defaults";
import { resolveFooterHref } from "@/lib/navigation";
import { GetAppButton } from "@/components/get-app-button";

/** Placeholder hrefs ("#", empty) lead nowhere, so they are not rendered. */
const isRealHref = (href?: string) => !!href && href.trim() !== "" && href.trim() !== "#";

const LEGAL_LINKS = [
  { label: "Privacy", to: "/privacy" },
  { label: "Terms", to: "/terms" },
  { label: "Cookies", to: "/cookies" },
] as const;

export function SiteFooter() {
  const { flags } = useFeatureFlags();
  const { value: footer } = useCmsSetting<FooterConfig>("footer", defaultFooter);
  const columns = (footer.columns ?? [])
    .map((col) => ({ ...col, items: (col.items ?? []).filter((i) => isRealHref(i.href) && isPathEnabled(flags, resolveFooterHref(i.href, i.label))) }))
    .filter((col) => col.items.length > 0);
  // Opens before LETT Music does, so it doesn't follow the music switch.
  const creators = columns.find((c) => c.title === "Creators") ?? columns[0];
  if (creators && !columns.some((c) => c.items.some((i) => i.href === "/music/join"))) creators.items.push({ label: "Become a LETT Music artist", href: "/music/join" });

  return (
    <footer data-site-footer className="site-footer section-gap border-t border-border">
      <div className="page-shell pt-12 pb-10 lg:py-14 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 md:grid-cols-5">
        <div className="col-span-2 sm:col-span-3 md:col-span-2 min-w-0">
          <img
            src={logo.url}
            alt="Lettflix — LoveWorld Entertainment Flix"
            width={180}
            height={140}
            className="h-16 lg:h-24 w-auto object-contain"
          />
          {footer.tagline && (
            <p className="mt-4 text-sm leading-relaxed text-[color:var(--muted-foreground)] max-w-sm">{footer.tagline}</p>
          )}
          <div className="mt-4"><GetAppButton gold /></div>
        </div>
        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title} className="min-w-0">
            <div className="text-sm font-semibold mb-3 text-brand-gold">{col.title}</div>
            <ul className="text-sm text-[color:var(--muted-foreground)]">
              {col.items.map((item) => (
                <li key={`${item.label}-${item.href}`}>
                  <a className="inline-flex min-h-11 items-center lg:min-h-9 hover:text-foreground transition-colors" href={resolveFooterHref(item.href, item.label)}>
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div>
        <div className="page-shell py-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-xs text-[color:var(--muted-foreground)]">
          <div>© {new Date().getFullYear()} {footer.copyright}</div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {LEGAL_LINKS.map((l) => (
              <Link key={l.to} to={l.to} className="inline-flex min-h-11 items-center text-brand-gold underline-offset-4 hover:underline">
                {l.label}
              </Link>
            ))}
            {footer.note && <span className="hidden md:inline">{footer.note}</span>}
          </div>
        </div>
      </div>
    </footer>
  );
}
