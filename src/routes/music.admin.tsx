import { createFileRoute, Link } from "@tanstack/react-router";
import { BrandLoader } from "@/components/brand-loader";
import { MusicCms } from "@/components/admin/music/music-cms";
import { StateMessage } from "@/components/page-parts";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/music/admin")({
  validateSearch: (s: Record<string, unknown>): { tab?: string } => (typeof s["tab"] === "string" ? { tab: s["tab"] } : {}),
  head: () => ({ meta: [{ title: "LETT Music Admin" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: MusicAdminPage,
});

function MusicAdminPage() {
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { user, isMusicStaff, isLettflixStaff, loading } = useAuth();
  if (loading) return <BrandLoader variant="section" label="Opening LETT Music Admin" />;
  if (!user) return <StateMessage title="Sign in to manage LETT Music" description="LETT Music admins and editors work here." action={<Button asChild className="h-11"><Link to="/auth" search={{ redirect: "/music/admin" }}>Sign in</Link></Button>} />;
  if (!isMusicStaff) return <StateMessage title="LETT Music Admin access required" description={isLettflixStaff ? "Your access covers Lettflix only. Ask the overall admin if you also need LETT Music." : "Ask the overall admin to give you access."} action={<Button asChild className="h-11"><Link to={isLettflixStaff ? "/admin" : "/"}>{isLettflixStaff ? "Open Lettflix Admin" : "Back to Lettflix"}</Link></Button>} />;
  return <MusicCms {...(tab ? { tab } : {})} onTab={(next) => void navigate({ search: { tab: next }, replace: true })} />;
}
