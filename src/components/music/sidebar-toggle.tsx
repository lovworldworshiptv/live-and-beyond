import type { ButtonHTMLAttributes } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "@/lib/utils";

/** Opens and closes the music menu; the two panel icons cross-fade. */
export function SidebarToggle({ open, className, ...props }: { open: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const icon = "sidebar-motion size-5 transition-opacity";
  return (
    <button type="button" aria-expanded={open} className={cn("grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-foreground transition-[background-color,scale] duration-200 hover:bg-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-95 motion-reduce:transition-none", className)} {...props}>
      <span aria-hidden="true" className="grid place-items-center *:col-start-1 *:row-start-1">
        <PanelLeftClose className={cn(icon, !open && "opacity-0")} />
        <PanelLeftOpen className={cn(icon, open && "opacity-0")} />
      </span>
    </button>
  );
}
