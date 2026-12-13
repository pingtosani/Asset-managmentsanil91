import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { fetchAssetAnalytics } from "./asset-analytics.server";
import { listAllTickets } from "./tickets.server";
import { reportRangeSchema, TICKET_STATUSES, TICKET_TYPES } from "./tickets.shared";

async function buildReport(context: { supabase: Parameters<typeof listAllTickets>[0] }, range: { from?: string | undefined; to?: string | undefined }) {
  const [assets, tickets] = await Promise.all([fetchAssetAnalytics(), listAllTickets(context.supabase, range)]);
  const byType = TICKET_TYPES.map((type) => {
    const matching = tickets.filter((ticket) => ticket.ticketType === type);
    return {
      type,
      ...Object.fromEntries(TICKET_STATUSES.map((status) => [status, matching.filter((ticket) => ticket.status === status).length])),
      total: matching.length,
    };
  });
  const months = new Map<string, number>();
  const regions = new Map<string, number>();
  for (const ticket of tickets) {
    const month = ticket.createdAt.slice(0, 7);
    months.set(month, (months.get(month) ?? 0) + 1);
    const region = ticket.regionName?.trim() || "Not recorded";
    regions.set(region, (regions.get(region) ?? 0) + 1);
  }
  return {
    tickets,
    byType,
    months: [...months].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name)),
    regions: [...regions].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    assets,
  };
}

export const getReports = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => reportRangeSchema.parse(value))
  .handler(async ({ data, context }) => buildReport(context, data));

export const exportTicketReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => reportRangeSchema.parse(value))
  .handler(async ({ data, context }) => {
    const tickets = await listAllTickets(context.supabase, data);
    return tickets.map((ticket) => ({
      ticket_number: ticket.ticketNumber,
      ticket_type: ticket.ticketType,
      status: ticket.status,
      far_code: ticket.farCode,
      asset_description: ticket.assetDescription,
      region_name: ticket.regionName,
      created_at: ticket.createdAt,
      updated_at: ticket.updatedAt,
      details: JSON.stringify(ticket.details),
    }));
  });

export const exportAssetRegionReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const analytics = await fetchAssetAnalytics();
    return analytics.regions.map((region) => ({ region: region.name, assets: region.count, not_found: region.notFound ?? 0 }));
  });
