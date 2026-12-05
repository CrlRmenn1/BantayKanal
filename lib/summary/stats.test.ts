import { describe, expect, it } from "vitest";
import { computeWeeklyStats, type SummaryReport } from "./stats";
import { renderWeeklySummary } from "@/lib/templates/weekly-summary";

const now = new Date("2026-12-10T04:00:00Z").getTime();
const ago = (days: number) => new Date(now - days * 86400000).toISOString();

let n = 0;
function report(over: Partial<SummaryReport>): SummaryReport {
  n++;
  return {
    id: `r${n}`,
    tracking_code: `BK-00000${n}`,
    status: "submitted",
    purok: "Purok 1",
    landmark: "Chapel",
    created_at: ago(1),
    verified_at: null,
    category: null,
    ai_category: null,
    ai_status: "pending",
    reported_category: "clogged_drain",
    urgency: null,
    auto_urgency: 3,
    cleanups: null,
    ratings: null,
    ...over,
  };
}

const reports = [
  report({}),
  report({ landmark: "  chapel " }), // different spacing/case still counts separately unless identical text
  report({ landmark: "Chapel", status: "verified", verified_at: ago(0.8), ai_status: "done", ai_category: "clogged_drain", category: "clogged_drain" }),
  report({ purok: "Purok 2", landmark: null, reported_category: "illegal_dumping", status: "cleared", created_at: ago(5), verified_at: ago(4.9), cleanups: { cleared_at: ago(3) }, ratings: { score: 4 } }),
  report({ status: "scheduled", created_at: ago(12), verified_at: ago(11) }), // overdue, not in this week
  report({ status: "rejected", landmark: "Chapel" }),
];

describe("weekly summary", () => {
  const stats = computeWeeklyStats(reports, [{ report_id: "r4", field: "urgency" }], now);

  it("counts only this week's new reports", () => {
    expect(stats.new_reports).toBe(5);
    expect(stats.by_status.rejected).toBe(1);
  });

  it("ranks hotspots and ignores rejected reports", () => {
    expect(stats.hotspots[0]).toEqual({ place: "Chapel, Purok 1", count: 2 });
  });

  it("lists open cases older than 7 days as overdue", () => {
    expect(stats.overdue.map((o) => o.tracking_code)).toEqual([reports[4].tracking_code]);
    expect(stats.open_cases).toBe(4);
  });

  it("measures response times and accuracy", () => {
    expect(stats.cleared_this_week).toBe(1);
    expect(stats.cleared_within_7_days).toEqual({ count: 1, of: 1 });
    expect(stats.ai_category_match).toEqual({ count: 1, of: 1 });
    expect(stats.rules_urgency_match).toEqual({ count: 1, of: 2 });
    expect(stats.average_rating).toBe(4);
  });

  it("renders the template with no leftover placeholders", () => {
    const text = renderWeeklySummary(stats);
    expect(text).toContain("NEW REPORTS THIS WEEK: 5");
    expect(text).toContain("1. Chapel, Purok 1 — 2 reports");
    expect(text).not.toMatch(/\{\w+\}/);
  });
});
