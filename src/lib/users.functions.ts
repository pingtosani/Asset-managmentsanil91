import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { saveAppUserSchema } from "./access.shared";

export const getStaffDirectory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { listAppUsers } = await import("./users.server");
    return listAppUsers(context.supabase, context.userId);
  });

export const saveAppUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => saveAppUserSchema.parse(value))
  .handler(async ({ data, context }) => {
    const { saveAppUser: save } = await import("./users.server");
    return save(context.supabase, context.userId, data);
  });
