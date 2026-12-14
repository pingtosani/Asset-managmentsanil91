import { z } from "zod";

export const SEARCH_COLUMNS = [
  "far_code",
  "serial_number",
  "employee_name",
  "host_name",
  "description",
] as const;
export const FILTER_COLUMNS = ["asset_category", "asset_status", "region_name"] as const;
export const VISIBLE_COLUMNS = [
  { key: "id", label: "id" },
  { key: "asset_category", label: "asset_category" },
  { key: "sl_no", label: "sl_no" },
  { key: "state", label: "state" },
  { key: "region_name", label: "region_name" },
  { key: "branch_id", label: "branch_id" },
  { key: "branch_name", label: "branch_name" },
  { key: "far_location", label: "far_location" },
  { key: "description", label: "description" },
  { key: "far_code", label: "far_code" },
  { key: "purchase_date", label: "purchase_date" },
  { key: "physically_available", label: "physically_available" },
  { key: "serial_number", label: "serial_number" },
  { key: "fs_serial_number", label: "fs_serial_number" },
  { key: "make", label: "make" },
  { key: "model_name", label: "model_name" },
  { key: "host_name", label: "host_name" },
  { key: "fs_asset_tag", label: "fs_asset_tag" },
  { key: "host_mac_id", label: "host_mac_id" },
  { key: "pc_count_label", label: "pc_count_label" },
  { key: "far_code_match_name", label: "far_code_match_name" },
  { key: "far_code_match_flag", label: "far_code_match_flag" },
  { key: "employee_name", label: "employee_name" },
  { key: "employee_id", label: "employee_id" },
  { key: "name_as_per_far", label: "name_as_per_far" },
  { key: "gkid_far", label: "gkid_far" },
  { key: "name_as_per_fs", label: "name_as_per_fs" },
  { key: "gkid_as_per_fs", label: "gkid_as_per_fs" },
  { key: "employee_match", label: "employee_match" },
  { key: "managed_by", label: "managed_by" },
  { key: "os_office_type", label: "os_office_type" },
  { key: "accops_key", label: "accops_key" },
  { key: "zscaler_username", label: "zscaler_username" },
  { key: "zscaler_match", label: "zscaler_match" },
  { key: "sentinelone_installed", label: "sentinelone_installed" },
  { key: "sentinelone_match", label: "sentinelone_match" },
  { key: "department", label: "department" },
  { key: "sub_department", label: "sub_department" },
  { key: "asset_status", label: "asset_status" },
  { key: "tab_id", label: "tab_id" },
  { key: "imei_number", label: "imei_number" },
  { key: "ems", label: "ems" },
  { key: "roit_name", label: "roit_name" },
  { key: "tl_name", label: "tl_name" },
  { key: "remarks", label: "remarks" },
  { key: "remarks_2", label: "remarks_2" },
] as const;
export const HIDDEN_FIELDS = ["zscaler_password"];

export const querySchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z
    .number()
    .int()
    .refine((n) => [25, 50, 100].includes(n))
    .default(50),
  search: z.string().max(200).default(""),
  filters: z.record(z.string(), z.string()).default({}),
  sortBy: z.string().default("id"),
  sortDir: z.enum(["asc", "desc"]).default("asc"),
});
export type AssetQuery = z.infer<typeof querySchema>;
export type AssetRow = Record<string, string | number | null>;

export const updateAssetSchema = z.object({
  id: z.number().int().positive(),
  changes: z
    .record(z.string(), z.string().max(2000).nullable())
    .refine((value) => Object.keys(value).length > 0, "Make at least one change."),
});
export type UpdateAssetInput = z.infer<typeof updateAssetSchema>;
