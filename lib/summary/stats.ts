import type { Category, Report, ReportStatus } from "@/lib/types";
import { effectiveCategory } from "@/lib/reports/queries";

const DAY = 24 * 60 * 60 * 1000;

export type SummaryReport = Pick<
  Report,
  | "id" | "tracking_code" | "status" | "purok" | "landmark" | "created_at" | "verified_at"
  | "category" | "ai_category" | "ai_status" | "reported_category" | "urgency" | "auto_urgency"
> & {
  cleanups: { cleared_at: string | null } | null;
  ratings: { score: number } | null;
};

export type SummaryCorrection = { report_id: string; field: "category" | "urgency" };

export type WeeklyStats = {
  week_start: string;
  week_end: string;
  new_reports: number;
  by_status: Record<ReportStatus, number>;
  by_category: Partial<Record<Category, number>>;
  hotspots: { place: string; count: number }[];
  open_cases: number;
  overdue: { tracking_code: string; place: string; status: ReportStatus; days_open: number }[];
  cleared_this_week: number;
  acknowledged_within_24h: { count: number; of: number };
  cleared_within_7_days: { count: number; of: number };
  ai_category_match: { count: number; of: number };
  rules_urgency_match: { count: number; of: number };
  average_rating: number | null;
  ratings_count: number;
};

const isoDate = (t: number) => new Date(t + 8 * 3600 * 1000).toISOString().slice(0, 10); // Philippine date

/** Where a report is, normalised so repeat reports of the same spot group together. */
export function placeKey(r: Pick<Report, "landmark" | "purok">): string {
  const landmark = r.landmark?.trim().replace(/\s+/g, " ");
  return landmark ? `${landmark}, ${r.purok}` : r.purok;
}

/**
 * Counts everything the weekly summary needs from the database rows.
 * Only numbers computed here appear in the summary text.
 */
export function computeWeeklyStats(reports: SummaryReport[], corrections: SummaryCorrection[], now = Date.now()): WeeklyStats {
  const start = now - 7 * DAY;
  const inWeek = (iso: string | null | undefined) => !!iso && new Date(iso).getTime() >= start && new Date(iso).getTime() <= now;

  const created = reports.filter((r) => inWeek(r.created_at));
  const by_status = { submitted: 0, verified: 0, scheduled: 0, cleared: 0, rejected: 0 } as Record<ReportStatus, number>;
  const by_category: Partial<Record<Category, number>> = {};
  const places = new Map<string, number>();
  for (const r of created) {
    by_status[r.status]++;
    const c = effectiveCategory(r);
    by_category[c] = (by_category[c] ?? 0) + 1;
    if (r.status !== "rejected") places.set(placeKey(r), (places.get(placeKey(r)) ?? 0) + 1);
  }
  const hotspots = [...places.entries()]
    .map(([place, count]) => ({ place, count }))
    .sort((a, b) => b.count - a.count || a.place.localeCompare(b.place))
    .slice(0, 3);

  const open = reports.filter((r) => r.status === "submitted" || r.status === "verified" || r.status === "scheduled");
  const overdue = open
    .filter((r) => now - new Date(r.created_at).getTime() > 7 * DAY)
    .map((r) => ({
      tracking_code: r.tracking_code,
      place: placeKey(r),
      status: r.status,
      days_open: Math.floor((now - new Date(r.created_at).getTime()) / DAY),
    }))
    .sort((a, b) => b.days_open - a.days_open);

  const ackable = created.filter((r) => r.verified_at || r.status === "submitted");
  const acknowledged = ackable.filter((r) => r.verified_at && new Date(r.verified_at).getTime() - new Date(r.created_at).getTime() <= DAY);

  const clearedThisWeek = reports.filter((r) => r.status === "cleared" && inWeek(r.cleanups?.cleared_at));
  const clearedFast = clearedThisWeek.filter(
    (r) => r.verified_at && r.cleanups?.cleared_at &&
      new Date(r.cleanups.cleared_at).getTime() - new Date(r.verified_at).getTime() <= 7 * DAY,
  );

  // Accuracy of the automatic suggestions on reports verified this week.
  const verifiedThisWeek = reports.filter((r) => inWeek(r.verified_at));
  const corrected = (id: string, field: "category" | "urgency") => corrections.some((c) => c.report_id === id && c.field === field);
  const aiChecked = verifiedThisWeek.filter((r) => r.ai_status === "done" && r.ai_category);
  const rulesChecked = verifiedThisWeek.filter((r) => r.auto_urgency != null);

  const rated = reports.filter((r) => r.ratings && inWeek(r.cleanups?.cleared_at));
  const average_rating = rated.length
    ? Math.round((rated.reduce((s, r) => s + (r.ratings?.score ?? 0), 0) / rated.length) * 10) / 10
    : null;

  return {
    week_start: isoDate(start),
    week_end: isoDate(now),
    new_reports: created.length,
    by_status,
    by_category,
    hotspots,
    open_cases: open.length,
    overdue,
    cleared_this_week: clearedThisWeek.length,
    acknowledged_within_24h: { count: acknowledged.length, of: ackable.length },
    cleared_within_7_days: { count: clearedFast.length, of: clearedThisWeek.length },
    ai_category_match: { count: aiChecked.filter((r) => !corrected(r.id, "category")).length, of: aiChecked.length },
    rules_urgency_match: { count: rulesChecked.filter((r) => !corrected(r.id, "urgency")).length, of: rulesChecked.length },
    average_rating,
    ratings_count: rated.length,
  };
}
