import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { scopeByRegion } from "./access.server";
import type { AccessContext } from "./access.shared";

export type CountRow = { name: string; count: number; notFound?: number };
export type AssetAnalytics = {
  total: number;
  available: number;
  notFound: number;
  unrecorded: number;
  olderThanSixYears: number;
  branches: number;
  categories: CountRow[];
  purchaseYears: CountRow[];
  regions: CountRow[];
  roit: CountRow[];
  statuses: CountRow[];
};

function increment(map: Map<string, number>, value: string | null, fallback = "Not recorded") {
  const key = value?.trim() || fallback;
  map.set(key, (map.get(key) ?? 0) + 1);
}

function rows(map: Map<string, number>): CountRow[] {
  return [...map]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export async function fetchAssetAnalytics(access: AccessContext): Promise<AssetAnalytics> {
  const categories = new Map<string, number>();
  const years = new Map<string, number>();
  const regions = new Map<string, number>();
  const regionNotFound = new Map<string, number>();
  const roit = new Map<string, number>();
  const statuses = new Map<string, number>();
  const branches = new Set<string>();
  let total = 0;
  let available = 0;
  let notFound = 0;
  let unrecorded = 0;
  let olderThanSixYears = 0;
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - 6);

  for (let from = 0; ; from += 1000) {
    let query = supabaseAdmin
      .from("masterasset")
      .select(
        "asset_category,purchase_date,region_name,roit_name,asset_status,physically_available,branch_id",
      );
    query = scopeByRegion(query, access);
    const { data, error } = await query.order("id").range(from, from + 999);
    if (error) {
      console.error(error);
      throw new Error("Couldn't calculate asset analytics.");
    }
    for (const asset of data ?? []) {
      total += 1;
      increment(categories, asset.asset_category);
      increment(regions, asset.region_name);
      increment(roit, asset.roit_name);
      increment(statuses, asset.asset_status);
      if (asset.branch_id?.trim()) branches.add(asset.branch_id.trim());
      const availability = asset.physically_available?.trim().toUpperCase();
      if (availability === "YES") available += 1;
      else if (availability === "NO") {
        notFound += 1;
        const region = asset.region_name?.trim() || "Not recorded";
        regionNotFound.set(region, (regionNotFound.get(region) ?? 0) + 1);
      } else unrecorded += 1;
      if (asset.purchase_date) {
        const date = new Date(asset.purchase_date);
        if (!Number.isNaN(date.getTime())) {
          increment(years, String(date.getUTCFullYear()), "Unknown");
          if (date < cutoff) olderThanSixYears += 1;
        }
      }
    }
    if (!data || data.length < 1000) break;
  }

  return {
    total,
    available,
    notFound,
    unrecorded,
    olderThanSixYears,
    branches: branches.size,
    categories: rows(categories),
    purchaseYears: rows(years).sort((a, b) => a.name.localeCompare(b.name)),
    regions: rows(regions).map((row) => ({ ...row, notFound: regionNotFound.get(row.name) ?? 0 })),
    roit: rows(roit),
    statuses: rows(statuses),
  };
}
