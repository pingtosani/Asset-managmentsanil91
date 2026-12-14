import { describe, expect, it } from "vitest";
import {
  canAccessRegion,
  canManageAssets,
  canManageTickets,
  canManageUsers,
} from "@/lib/access.shared";

const regionAccess = { role: "region_admin" as const, regions: ["Bangalore Region"] };

describe("region-based access rules", () => {
  it("Users cannot edit assets or approve tickets", () => {
    expect(canManageAssets("user")).toBe(false);
    expect(canManageTickets("user")).toBe(false);
  });

  it("Region Admins can edit assets and approve tickets", () => {
    expect(canManageAssets("region_admin")).toBe(true);
    expect(canManageTickets("region_admin")).toBe(true);
  });

  it("Region Admins can access only their assigned regions", () => {
    expect(canAccessRegion(regionAccess, "Bangalore Region")).toBe(true);
    expect(canAccessRegion(regionAccess, "Cochin Division")).toBe(false);
    expect(canAccessRegion(regionAccess, null)).toBe(false);
  });

  it("Super Admins can access every region and manage users", () => {
    expect(canAccessRegion({ role: "super_admin", regions: [] }, "Cochin Division")).toBe(true);
    expect(canAccessRegion({ role: "super_admin", regions: [] }, null)).toBe(true);
    expect(canManageUsers("super_admin")).toBe(true);
  });

  it("Region Admins cannot manage users", () => {
    expect(canManageUsers("region_admin")).toBe(false);
    expect(canManageUsers("user")).toBe(false);
  });
});
