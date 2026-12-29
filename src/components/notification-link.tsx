import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { notificationTarget } from "@/lib/notification-target";

/** Shared by the inbox and popup so absolute Lettflix links never leave the app. */
export function NotificationLink({ href, children, className, onClick }: {
  href: string;
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  const target = notificationTarget(href);
  if (!target) return <span className={className}>{children}</span>;
  if (target.internal) {
    const url = new URL(target.path, "https://lettflix.com");
    return <Link to={url.pathname} search={Object.fromEntries(url.searchParams) as never} hash={target.hash} className={className} onClick={onClick}>{children}</Link>;
  }
  return <a href={target.href} className={className} onClick={onClick} rel="noopener noreferrer">{children}</a>;
}