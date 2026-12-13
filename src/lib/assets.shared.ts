import { z } from "zod";

export const SEARCH_COLUMNS = ["far_code", "serial_number", "employee_name", "host_name", "description"] as const;
export const FILTER_COLUMNS = ["asset_category", "asset_status", "region_name"] as const;
export const VISIBLE_COLUMNS = [
  { key: "far_code", label: "FAR code" },
  { key: "asset_category", label: "Category" },
  { key: "description", label: "Description" },
  { key: "make", label: "Make" },
  { key: "model_name", label: "Model" },
  { key: "serial_number", label: "Serial no." },
  { key: "employee_name", label: "Employee" },
  { key: "branch_name", label: "Branch" },
  { key: "region_name", label: "Region" },
  { key: "asset_status", label: "Status" },
  { key: "purchase_date", label: "Purchase date" },
] as const;
export const HIDDEN_FIELDS = ["zscaler_password"];

export const querySchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().refine((n) => [25, 50, 100].includes(n)).default(50),
  search: z.string().max(200).default(""),
  filters: z.record(z.string(), z.string()).default({}),
  sortBy: z.string().default("id"),
  sortDir: z.enum(["asc", "desc"]).default("asc"),
});
export type AssetQuery = z.infer<typeof querySchema>;
export type AssetRow = Record<string, string | number | null>;
