import { describe, expect, it } from "vitest";
import { buildFormalReport } from "./formal-report";
import { fillTemplate } from "./fill";

const report = {
  tracking_code: "BK-7F3K2Q",
  created_at: "2026-12-01T02:00:00Z",
  landmark: "Beside the chapel",
  purok: "Purok 1",
  latitude: null,
  longitude: null,
  note: "Barado ang kanal",
  triage_reason: "The drain is fully blocked.",
  flood_risk: "high" as const,
  report_language: "en" as const,
};

describe("formal report template", () => {
  it("fills every placeholder in English", () => {
    const text = buildFormalReport(report, { category: "clogged_drain", urgency: 5, officialName: "Juan Dela Cruz" });
    expect(text).toContain("BK-7F3K2Q");
    expect(text).toContain("clogged drain at Beside the chapel, Purok 1");
    expect(text).toContain("urgency 5 out of 5, with high flood risk");
    expect(text).toContain("Juan Dela Cruz");
    expect(text).not.toMatch(/\{\w+\}/);
  });

  it("uses the Filipino template when the resident chose Filipino", () => {
    const text = buildFormalReport({ ...report, report_language: "fil" }, { category: "clogged_drain", urgency: 4, officialName: "Ana" });
    expect(text).toContain("ULAT NG INSIDENTE");
    expect(text).toContain("baradong kanal");
    expect(text).not.toMatch(/\{\w+\}/);
  });

  it("leaves unknown placeholders visible", () => {
    expect(fillTemplate("Hi {name} {missing}", { name: "Ana" })).toBe("Hi Ana {missing}");
  });
});
