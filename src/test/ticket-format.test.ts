import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { AccessContext } from "@/lib/access.shared";
import {
  createTicketSchema,
  ticketAssetDetails,
  TICKET_FIELDS,
  TICKET_TYPES,
  REQUIRED_TICKET_FIELDS,
} from "@/lib/tickets.shared";

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { id: 12, far_code: "LPT0004036", description: "Laptop", region_name: "Region" },
            error: null,
          }),
        }),
      }),
    }),
  },
}));
vi.mock("@/lib/access.server", () => ({ scopeByRegion: (query: unknown) => query }));
import { createTicket } from "@/lib/tickets.server";

describe("Excel ticket submission rules", () => {
  for (const ticketType of TICKET_TYPES) {
    it(`preserves every supplied ${ticketType} Excel field in the ticket details`, () => {
      const details = Object.fromEntries(
        TICKET_FIELDS[ticketType].map(([key]) => [key, `value for ${key}`]),
      );
      const parsed = createTicketSchema.parse({ assetId: 12, ticketType, details });
      expect(parsed.details).toEqual(details);
    });
    it(`writes every ${ticketType} field and returns it in saved ticket details`, async () => {
      const details = Object.fromEntries(
        TICKET_FIELDS[ticketType].map(([key]) => [key, `value for ${key}`]),
      );
      const insert = vi.fn((input: Record<string, unknown>) => ({
        select: () => ({
          single: async () => ({
            data: {
              ...input,
              id: "ticket-id",
              ticket_number: 1,
              status: "Open",
              created_at: "2026-12-21T00:00:00Z",
              updated_at: "2026-12-21T00:00:00Z",
            },
            error: null,
          }),
        }),
      }));
      const db = { from: () => ({ insert }) } as unknown as SupabaseClient<Database>;
      const access: AccessContext = {
        id: "access",
        userId: "requester",
        fullName: "Staff",
        email: "staff@app.local",
        active: true,
        role: "super_admin",
        regions: [],
      };
      const saved = await createTicket(
        db,
        "requester",
        createTicketSchema.parse({ assetId: 12, ticketType, details }),
        access,
      );
      expect(insert).toHaveBeenCalledWith(
        expect.objectContaining({
          details,
          ticket_type: ticketType,
          requester_id: "requester",
          asset_id: 12,
        }),
      );
      expect(saved.details).toEqual(details);
    });
    for (const field of REQUIRED_TICKET_FIELDS[ticketType]) {
      it(`rejects ${ticketType} without ${field}`, () => {
        const details = Object.fromEntries(
          TICKET_FIELDS[ticketType].map(([key]) => [key, key === field ? " " : "value"]),
        );
        expect(createTicketSchema.safeParse({ assetId: 12, ticketType, details }).success).toBe(
          false,
        );
      });
    }
  }
  it("fills only known asset data without inventing lookup codes or headings", () => {
    expect(
      ticketAssetDetails({
        id: 12,
        farCode: "LPT0004036",
        description: "Laptop",
        serialNumber: "PW0P3R4F",
        employeeName: "Prabha M",
        employeeId: "GK103015",
        branchName: "Barabanki",
        branchId: "IN0013695",
        regionName: "Region",
        farLocation: null,
      }),
    ).toEqual({
      assetCode: "LPT0004036",
      description: "Laptop",
      userFromName: "Prabha M",
      userFromCode: "GK103015",
      locationFromName: "Barabanki",
      locationFromCode: "IN0013695",
      branchName: "Barabanki",
      branchId: "IN0013695",
      serialNumber: "PW0P3R4F",
      farSerialNumber: "PW0P3R4F",
    });
  });
  it("keeps previous deletion submissions compatible", () => {
    expect(
      createTicketSchema.safeParse({
        assetId: 12,
        ticketType: "Asset Deletion",
        details: { reason: "Broken" },
      }).success,
    ).toBe(true);
  });
});
