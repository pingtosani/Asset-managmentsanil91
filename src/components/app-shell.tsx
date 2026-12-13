import { useEffect, useState } from "react";
import { Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LayoutDashboard, LogOut, Package, UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

const NAV = [
  { to: "/", label: "Dashboard" },
  { to: "/assets", label: "Assets" },
  { to: "/tickets", label: "Tickets" },
  { to: "/reports", label: "Reports" },
  { to: "/users", label: "Users" },
] as const;

export function AppShell() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? ""));
  }, []);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", search: {}, replace: true });
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-4 px-4">
          <Link to="/" className="flex shrink-0 items-center gap-2" aria-label="Asset dashboard">
            <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Package className="size-4" />
            </span>
            <span className="hidden text-sm font-semibold lg:inline">Asset Management</span>
          </Link>
          <nav className="flex min-w-0 gap-1 overflow-x-auto text-sm" aria-label="Main navigation">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: true }}
                activeProps={{ className: "bg-accent font-medium text-accent-foreground" }}
                inactiveProps={{ className: "text-muted-foreground hover:bg-accent/60 hover:text-foreground" }}
                className="whitespace-nowrap rounded-md px-3 py-1.5 transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <LayoutDashboard className="hidden size-4 text-muted-foreground sm:block" />
            <span className="hidden max-w-40 truncate text-xs text-muted-foreground md:block">{email}</span>
            <UserRound className="size-4 text-muted-foreground" />
            <Button variant="ghost" size="icon" onClick={signOut} aria-label="Sign out" title="Sign out">
              <LogOut className="size-4" />
            </Button>
          </div>
        </div>
      </header>
      <Outlet />
    </div>
  );
}
