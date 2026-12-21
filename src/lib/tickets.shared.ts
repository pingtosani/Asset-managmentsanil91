import { z } from "zod";

export const TICKET_TYPES = [
  "User Transfer",
  "Location Transfer",
  "Asset Deletion",
  "Serial Number Update",
] as const;
export const TICKET_STATUSES = ["Open", "Approved", "Rejected", "Cancelled"] as const;

type TicketField = readonly [key: string, label: string];
const commonFields: TicketField[] = [
  ["staffName", "Staff Name"],
  ["oldAssetCode", "Old Asset Code"],
  ["assetCode", "Asset Code"],
  ["description", "Description"],
  ["lookupCode", "Lookup Code"],
  ["shortHeading", "Short Heading"],
];

/** Column order and labels come from the supplied Excel workbook. */
export const TICKET_FIELDS: Record<TicketType, TicketField[]> = {
  "Location Transfer": [
    ...commonFields,
    ["locationFromName", "Location From Name"],
    ["locationFromCode", "Location From Code (D-1)"],
    ["locationToName", "To Location Name (New)"],
    ["locationToCode", "To Location Code (New)"],
    ["assetNoteCode", "Asset Note Code"],
  ],
  "User Transfer": [
    ...commonFields,
    ["userFromName", "User From Name"],
    ["userFromCode", "User From Code (D-1)"],
    ["userToName", "To User Name"],
    ["userToCode", "To User Code (New)"],
    ["serialNumber", "Serial Number"],
    ["assetNoteCode", "Asset Note Code"],
  ],
  "Serial Number Update": [
    ...commonFields,
    ["farSerialNumber", "SL  Number AS PER FAR"],
    ["newSerialNumber", "SL  Number AS PER ASSET"],
    ["remarks", "Remarks"],
  ],
  "Asset Deletion": [
    ["staffName", "Staff Name"],
    ["slno", "slno"],
    ["oldAssetCode", "Old Asset Code"],
    ["assetCode", "Asset Code"],
    ["branchName", "Branch Name"],
    ["branchId", "Branch ID"],
    ["description", "Description"],
    ["lookupCode", "Lookup Code"],
    ["shortHeading", "Short Heading"],
    ["assetStatus", "Asset Status"],
    ["tl", "TL"],
    ["decommissionDate", "Decommission Date"],
    ["remarks", "Remarks"],
    ["disposalDate", "Disposal Date"],
    ["disposalPrice", "Disposal Price"],
    ["baseValue", "Base value"],
    ["roundedBaseValue", "Base value with roundoff"],
    ["totalTax", "Total tax"],
    ["cgst", "cgst"],
    ["sgst", "sgst"],
    ["depositAmount", "Deposit amount"],
    ["disposalReference", "Disposal Reference"],
    ["disposalCurrency", "Disposal Price Currency"],
    ["disposalCustomerCode", "Disposal Customer Code"],
    ["vendorCode", "Vendor code"],
    ["vendorName", "Vendor Name"],
    ["disposalMode", "Bank deposit 2750/Buyback/Writeoff / Lost /Theft"],
    ["iom", "IOM"],
  ],
};

export const REQUIRED_TICKET_FIELDS: Record<TicketType, string[]> = {
  "User Transfer": ["userFromName", "userFromCode", "userToName", "userToCode"],
  "Location Transfer": ["locationFromName", "locationFromCode", "locationToName", "locationToCode"],
  "Asset Deletion": ["remarks"],
  "Serial Number Update": ["newSerialNumber"],
};

export type LocationChoice = { name: string; code: string };
export const LOCATION_CODE_FIELDS: Record<string, string> = {
  locationFromName: "locationFromCode",
  locationToName: "locationToCode",
  branchName: "branchId",
};

export function matchingLocation(name: string, choices: LocationChoice[], hasMore: boolean) {
  if (hasMore) return null;
  const matches = choices.filter((choice) => choice.name.toLowerCase() === name.trim().toLowerCase());
  const codes = new Set(matches.map((choice) => choice.code));
  return codes.size === 1 ? matches[0] ?? null : null;
}

export function ticketAssetDetails(asset: AssetChoice): TicketDetails {
  return {
    assetCode: asset.farCode,
    description: asset.description ?? "",
    userFromName: asset.employeeName ?? "",
    userFromCode: asset.employeeId ?? "",
    locationFromName: asset.branchName ?? asset.farLocation ?? "",
    locationFromCode: asset.branchId ?? "",
    branchName: asset.branchName ?? "",
    branchId: asset.branchId ?? "",
    serialNumber: asset.serialNumber ?? "",
    farSerialNumber: asset.serialNumber ?? "",
  };
}

const details = z.record(z.string(), z.string().max(500)).default({});

export const createTicketSchema = z
  .object({
    assetId: z.number().int().positive(),
    ticketType: z.enum(TICKET_TYPES),
    details,
  })
  .superRefine((value, context) => {
    for (const field of REQUIRED_TICKET_FIELDS[value.ticketType]) {
      // Preserve compatibility with tickets created using the previous deletion form.
      if (value.ticketType === "Asset Deletion" && value.details["reason"]?.trim()) continue;
      if (!value.details[field]?.trim()) {
        context.addIssue({
          code: "custom",
          path: ["details", field],
          message: "This field is required.",
        });
      }
    }
  });

export const ticketQuerySchema = z.object({
  status: z.enum(TICKET_STATUSES).optional(),
  ticketType: z.enum(TICKET_TYPES).optional(),
});

export const updateTicketSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(TICKET_STATUSES),
});

export const reportRangeSchema = z.object({
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export type TicketType = (typeof TICKET_TYPES)[number];
export type TicketStatus = (typeof TICKET_STATUSES)[number];
export type TicketDetails = Record<string, string>;
export type TicketRow = {
  id: string;
  ticketNumber: number;
  ticketType: TicketType;
  status: TicketStatus;
  requesterId: string;
  assetId: number;
  farCode: string;
  assetDescription: string | null;
  regionName: string | null;
  details: TicketDetails;
  createdAt: string;
  updatedAt: string;
};
export type AssetChoice = {
  id: number;
  farCode: string;
  description: string | null;
  serialNumber: string | null;
  employeeName: string | null;
  employeeId: string | null;
  branchName: string | null;
  branchId: string | null;
  regionName: string | null;
  farLocation: string | null;
};
