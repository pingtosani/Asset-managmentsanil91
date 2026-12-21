import { describe, expect, it } from "vitest";
import { matchingLocation, LOCATION_CODE_FIELDS } from "@/lib/tickets.shared";

describe("asset master location autofill", () => {
  const choices = [{ name: "Barabanki", code: "IN0013695" }, { name: "Bangalore", code: "IN000001" }];
  it("fills the corresponding ID for a complete name, ignoring case and surrounding spaces", () => {
    expect(matchingLocation(" barabanki ", choices, false)).toEqual(choices[0]);
  });
  it("does not guess a code for a partial or unknown name", () => {
    expect(matchingLocation("Bara", choices, false)).toBeNull();
    expect(matchingLocation("Unknown", choices, false)).toBeNull();
  });
  it("requires selection when one name has multiple IDs", () => {
    expect(matchingLocation("Barabanki", [...choices, { name: "Barabanki", code: "OTHER" }], false)).toBeNull();
  });
  it("does not infer a code from a truncated result set", () => {
    expect(matchingLocation("Barabanki", choices, true)).toBeNull();
  });
  it("links both transfer locations and the deletion branch to their code fields", () => {
    expect(LOCATION_CODE_FIELDS).toEqual({ locationFromName: "locationFromCode", locationToName: "locationToCode", branchName: "branchId" });
  });
});