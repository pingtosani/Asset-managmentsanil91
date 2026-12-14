import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { scopeByRegion } from "./access.server";
import { canAccessRegion, canManageAssets, type AccessContext } from "./access.shared";
import {
  FILTER_COLUMNS,
  HIDDEN_FIELDS,
  SEARCH_COLUMNS,
  VISIBLE_COLUMNS,
  type AssetQuery,
  type AssetRow,
  type UpdateAssetInput,
} from "./assets.shared";

const SORTABLE = new Set<string>(["id", ...VISIBLE_COLUMNS.map((c) => c.key)]);
const EDITABLE = new Set<string>(VISIBLE_COLUMNS.map((c) => c.key).filter((key) => key !== "id"));

function strip(row: Record<string, unknown>): AssetRow {
  const out: AssetRow = {};
  for (const [k, v] of Object.entries(row)) {
    if (HIDDEN_FIELDS.includes(k)) continue;
    out[k] = v == null ? null : typeof v === "number" ? v : String(v);
  }
  return out;
}

function build(q: AssetQuery, count: boolean, access: AccessContext) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let b: any = (supabaseAdmin as any)
    .from("masterasset")
    .select("*", count ? { count: "exact" } : undefined);
  b = scopeByRegion(b, access);
  const term = q.search
    .trim()
    .replace(/[,()*%\\]/g, " ")
    .trim();
  if (term) b = b.or(SEARCH_COLUMNS.map((c) => `${c}.ilike.%${term}%`).join(","));
  for (const col of FILTER_COLUMNS) {
    const v = q.filters[col];
    if (v) b = b.eq(col, v);
  }
  const sortBy = SORTABLE.has(q.sortBy) ? q.sortBy : "id";
  b = b.order(sortBy, { ascending: q.sortDir === "asc", nullsFirst: false });
  if (sortBy !== "id") b = b.order("id", { ascending: true });
  return b;
}

export async function fetchAssetPage(q: AssetQuery, access: AccessContext) {
  const from = (q.page - 1) * q.pageSize;
  const { data, error, count } = await build(q, true, access).range(from, from + q.pageSize - 1);
  if (error) {
    console.error(error);
    return { rows: [] as AssetRow[], total: 0, error: "Couldn't load assets from the database." };
  }
  return {
    rows: (data ?? []).map(strip),
    total: (count ?? 0) as number,
    error: null as string | null,
  };
}

export async function fetchAllFiltered(q: AssetQuery, access: AccessContext) {
  const rows: AssetRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build(q, false, access).range(from, from + 999);
    if (error) {
      console.error(error);
      return { rows: [] as AssetRow[], error: "Couldn't export assets." };
    }
    rows.push(...(data ?? []).map(strip));
    if (!data || data.length < 1000) break;
  }
  return { rows, error: null as string | null };
}

export async function fetchFilterOptions(access: AccessContext) {
  const sets: Record<string, Set<string>> = Object.fromEntries(
    FILTER_COLUMNS.map((c) => [c, new Set<string>()]),
  );
  for (let from = 0; ; from += 1000) {
    let query = supabaseAdmin.from("masterasset").select(FILTER_COLUMNS.join(","));
    query = scopeByRegion(query, access);
    const { data, error } = await query.order("id").range(from, from + 999);
    if (error) {
      console.error(error);
      return { options: {} as Record<string, string[]>, error: "Couldn't load filter options." };
    }
    for (const r of (data ?? []) as unknown as Record<string, string | null>[]) {
      for (const c of FILTER_COLUMNS) {
        const v = r[c];
        if (v && v.trim()) sets[c]?.add(v);
      }
    }
    if (!data || data.length < 1000) break;
  }
  const options: Record<string, string[]> = {};
  for (const c of FILTER_COLUMNS) options[c] = [...(sets[c] ?? [])].sort();
  return { options, error: null as string | null };
}

export async function updateAsset(input: UpdateAssetInput, access: AccessContext) {
  if (!canManageAssets(access.role))
    throw new Error("Only Region Admins and Super Admins can edit assets.");
  const changes: Record<string, string | null> = {};
  for (const [key, value] of Object.entries(input.changes))
    if (EDITABLE.has(key)) changes[key] = value;
  if (Object.keys(changes).length === 0) throw new Error("No editable fields were supplied.");
  if ("region_name" in changes && !canAccessRegion(access, changes["region_name"] ?? null)) {
    throw new Error("You cannot move an asset outside your assigned regions.");
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query: any = (supabaseAdmin as any).from("masterasset").update(changes).eq("id", input.id);
  query = scopeByRegion(query, access);
  const { data, error } = await query.select("*").maybeSingle();
  if (error) {
    console.error(error);
    throw new Error("Couldn't save the asset changes.");
  }
  if (!data) throw new Error("The asset was not found in your assigned regions.");
  return strip(data as Record<string, unknown>);
}
