import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createTicketSchema, ticketQuerySchema, updateTicketSchema } from "./tickets.shared";
import { createTicket, listTickets, searchAssets, updateTicketStatus } from "./tickets.server";

export const searchTicketAssets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => z.object({ search: z.string().max(200) }).parse(value))
  .handler(async ({ data }) => searchAssets(data.search));

export const raiseTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => createTicketSchema.parse(value))
  .handler(async ({ data, context }) => createTicket(context.supabase, context.userId, data));

export const getTickets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => ticketQuerySchema.parse(value))
  .handler(async ({ data, context }) => {
    const [result, role] = await Promise.all([
      listTickets(context.supabase, data),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    ]);
    return { ...result, isAdmin: Boolean(role.data) };
  });

export const changeTicketStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => updateTicketSchema.parse(value))
  .handler(async ({ data, context }) => updateTicketStatus(context.supabase, data.id, data.status));
