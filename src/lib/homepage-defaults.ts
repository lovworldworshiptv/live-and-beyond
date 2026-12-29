import studioWide from "@/assets/collage-broadcast-wide.webp.asset.json";
import studioPhone from "@/assets/collage-broadcast-phone.webp.asset.json";

export type NavItem = { label: string; to: string; children?: NavItem[] };
export type NavConfig = { items: NavItem[] };

export type BottomNavItem = { label: string; to: string; icon: string };
export type BottomNavConfig = { items: BottomNavItem[] };

export type HeroCta = { label: string; to: string; hash?: string };
export type HeroStat = { k: string; v: string };
export type HeroSlide = {
  /** When false, the slide is hidden from the homepage carousel. Defaults to visible. */
  visible?: boolean;
  imageUrl?: string | null;
  /** Optional portrait artwork for phones; wide artwork remains the fallback. */
  mobileImageUrl?: string | null;
  badge?: string;
  badgeMeta?: string;
  title?: string;
  titleAccent?: string;
  description?: string;
  /** Meta line shown under the title, e.g. "Gritty · Action · Series" */
  meta?: string;
  /** Slug of the linked on-demand title — powers Watch Now / More Info. */
  contentId?: string;
  programmeId?: string;
  ppvEventId?: string;
  primaryCta?: HeroCta;
  secondaryCta?: HeroCta;
  tertiaryCta?: HeroCta;
};
export type HeroConfig = {
  /** When false, the main banner is excluded from the carousel. Defaults to visible. */
  visible?: boolean;
  badge: string;
  badgeMeta: string;
  title: string;
  titleAccent: string;
  description: string;
  imageUrl?: string | null;
  /** Optional portrait artwork for phones; wide artwork remains the fallback. */
  mobileImageUrl?: string | null;
  primaryCta: HeroCta;
  secondaryCta: HeroCta;
  tertiaryCta: HeroCta;
  stats: HeroStat[];
  /** Optional multi-banner autoslide. If empty, hero renders the single legacy image + text. */
  slides?: HeroSlide[];
  /** Auto-rotation interval in milliseconds. */
  intervalMs?: number;
};


export type FooterLink = { label: string; href: string };
export type FooterColumn = { title: string; items: FooterLink[] };
export type FooterConfig = {
  tagline: string;
  copyright: string;
  note: string;
  columns: FooterColumn[];
};

export const defaultNav: NavConfig = {
  items: [
    { label: "Home", to: "/" },
    { label: "Channels", to: "/channels" },
    { label: "Guide", to: "/guide" },
    {
      label: "Browse",
      to: "/movies",
      children: [
        { label: "Movies", to: "/movies" },
        { label: "Series", to: "/series" },
        { label: "Documentaries", to: "/documentaries" },
        { label: "Podcasts", to: "/podcasts" },
        { label: "Radio", to: "/radio" },
      ],
    },
    { label: "Games", to: "/games" },
    { label: "Pricing", to: "/pricing" },
  ],
};

export const defaultBottomNav: BottomNavConfig = {
  items: [
    { label: "Home", to: "/", icon: "home" },
    { label: "Channels", to: "/channels", icon: "tv" },
    { label: "Movies", to: "/movies", icon: "film" },
    { label: "Games", to: "/games", icon: "gamepad" },
    { label: "Profile", to: "/profile", icon: "user" },
  ],
};

/** Icon keys selectable for bottom nav items in the CMS. */
export { bottomNavIcons } from "@/lib/bottom-nav-icons";


export const defaultHero: HeroConfig = {
  badge: "Live now",
  badgeMeta: "",
  imageUrl: studioWide.url,
  mobileImageUrl: studioPhone.url,
  title: "The future of broadcasting,",
  titleAccent: "streaming together.",
  description:
    "Live television, radio, podcasts, events and premium on-demand — discover everything from broadcasters, ministries and creators worldwide. One subscription. One ecosystem.",
  primaryCta: { label: "Watch Live", to: "/channels" },
  secondaryCta: { label: "Browse Channels", to: "/channels" },
  tertiaryCta: { label: "Open Live Guide", to: "/guide" },
  stats: [],
  slides: [],
  intervalMs: 6000,
};

export const defaultFooter: FooterConfig = {
  tagline:
    "The future of digital broadcasting. Live channels, radio, podcasts and on-demand entertainment — one subscription, one ecosystem.",
  copyright: "LoveWorld Entertainment Flix. All rights reserved.",
  note: "Made for a borderless broadcast future.",
  columns: [
    {
      title: "Platform",
      items: [
        { label: "Channels", href: "/channels" },
        { label: "Movies", href: "/movies" },
        { label: "Series", href: "/series" },
        { label: "Documentaries", href: "/documentaries" },
        { label: "Radio", href: "/radio" },
        { label: "Podcasts", href: "/podcasts" },
        { label: "Live Guide", href: "/guide" },
      ],
    },
    {
      title: "Creators",
      items: [
        { label: "Become a Partner", href: "/auth" },
        { label: "Creator Studio", href: "/studio" },
        { label: "Channel Portal", href: "/studio" },
        { label: "Analytics", href: "/studio" },
      ],
    },
    {
      title: "Company",
      items: [
        { label: "About", href: "#" },
        { label: "Careers", href: "#" },
        { label: "Press", href: "#" },
        { label: "Contact", href: "#" },
      ],
    },
    {
      title: "Legal",
      items: [
        { label: "Privacy Policy", href: "/privacy" },
        { label: "Terms of Use", href: "/terms" },
        { label: "Cookies Notice", href: "/cookies" },
      ],
    },
  ],
};
