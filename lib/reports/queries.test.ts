import { describe, expect, it } from "vitest";
import { byUrgencyThenDate, effectiveCategory, isOverdue } from "./queries";

const now = new Date("2026-12-10T00:00:00Z").getTime();
const daysAgo = (d: number) => new Date(now - d * 86400000).toISOString();

describe("dashboard helpers", () => {
  it("sorts by urgency, then oldest first", () => {
    const rows = [
      { urgency: null, auto_urgency: 3, created_at: daysAgo(1) },
      { urgency: 5, auto_urgency: 2, created_at: daysAgo(1) },
      { urgency: null, auto_urgency: 3, created_at: daysAgo(3) },
    ];
    expect(rows.sort(byUrgencyThenDate).map((r) => r.urgency ?? r.auto_urgency)).toEqual([5, 3, 3]);
    expect(rows[1].created_at).toBe(daysAgo(3));
  });

  it("flags unacknowledged reports after 24 hours", () => {
    expect(isOverdue({ status: "submitted", created_at: daysAgo(2), verified_at: null }, now)).toBe(true);
    expect(isOverdue({ status: "submitted", created_at: daysAgo(0.5), verified_at: null }, now)).toBe(false);
  });

  it("flags verified reports not cleared within 7 days", () => {
    expect(isOverdue({ status: "scheduled", created_at: daysAgo(10), verified_at: daysAgo(8) }, now)).toBe(true);
    expect(isOverdue({ status: "cleared", created_at: daysAgo(30), verified_at: daysAgo(29) }, now)).toBe(false);
  });

  it("prefers the official category, then the AI, then the resident's choice", () => {
    expect(effectiveCategory({ category: "other", ai_category: "clogged_drain", ai_status: "done", reported_category: "illegal_dumping" })).toBe("other");
    expect(effectiveCategory({ category: null, ai_category: "clogged_drain", ai_status: "done", reported_category: "illegal_dumping" })).toBe("clogged_drain");
    expect(effectiveCategory({ category: null, ai_category: null, ai_status: "pending", reported_category: "illegal_dumping" })).toBe("illegal_dumping");
  });
});
