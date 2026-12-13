import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getStaffDirectory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const profiles = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await context.supabase.from("profiles").select("id,email,full_name,avatar_url,designation,department,created_at").order("created_at", { ascending: false }).range(from, from + 999);
      if (error) {
        console.error(error);
        throw new Error("Couldn't load staff profiles.");
      }
      profiles.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    const { data: roles, error: roleError } = await context.supabase.from("user_roles").select("user_id,role").range(0, 999);
    if (roleError) {
      console.error(roleError);
      throw new Error("Couldn't load staff roles.");
    }
    return {
      currentUserId: context.userId,
      staff: profiles.map((profile) => ({
        ...profile,
        roles: (roles ?? []).filter((role) => role.user_id === profile.id).map((role) => role.role),
      })),
    };
  });
