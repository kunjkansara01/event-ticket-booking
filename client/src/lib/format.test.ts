import { describe, expect, it } from "vitest";
import { formatDateTime } from "./format.js";

describe("formatDateTime", () => {
  it("names the timezone, so '7:00 pm' is never ambiguous (finding 29)", () => {
    const iso = "2026-12-19T13:30:00.000Z";
    const zone = new Intl.DateTimeFormat("en-IN", { timeZoneName: "short" })
      .formatToParts(new Date(iso))
      .find((p) => p.type === "timeZoneName")!.value;
    expect(formatDateTime(iso)).toContain(zone);
  });
});
