import { createFileRoute, Outlet } from "@tanstack/react-router";
import { MusicShell } from "@/components/music/music-shell";

export const Route = createFileRoute("/music")({ component: () => <MusicShell><Outlet /></MusicShell> });
