import { createServerFn } from "@tanstack/react-start";
import { querySchema } from "./assets.shared";
import { fetchAllFiltered, fetchAssetPage, fetchFilterOptions } from "./assets.server";

export const getAssetPage = createServerFn({ method: "POST" })
  .inputValidator((d) => querySchema.parse(d))
  .handler(async ({ data }) => fetchAssetPage(data));

export const exportAssets = createServerFn({ method: "POST" })
  .inputValidator((d) => querySchema.parse(d))
  .handler(async ({ data }) => fetchAllFiltered(data));

export const getFilterOptions = createServerFn({ method: "GET" }).handler(async () => fetchFilterOptions());
