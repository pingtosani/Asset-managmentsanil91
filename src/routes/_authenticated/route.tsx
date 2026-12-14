import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/app-shell";
import { accessQuery } from "@/lib/access.functions";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context, location }) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw redirect({ to: "/auth", search: {} });
    const access = await context.queryClient.ensureQueryData(accessQuery);
    if (!access?.active && location.pathname !== "/no-access") throw redirect({ to: "/no-access" });
    if (access?.active && location.pathname === "/no-access") throw redirect({ to: "/" });
    if (location.pathname === "/users" && access?.role !== "super_admin")
      throw redirect({ to: "/" });
  },
  component: AppShell,
});
