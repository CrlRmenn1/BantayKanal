import { BARANGAY_NAME, CATEGORY_LABELS, STATUS_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import type { WeeklyStats } from "@/lib/summary/stats";
import type { Category, ReportStatus } from "@/lib/types";
import { fillTemplate } from "./fill";

/**
 * Weekly summary template for the barangay session. Every number comes from
 * computeWeeklyStats() (database counts); nothing is invented.
 */
export const WEEKLY_SUMMARY_TEMPLATE = `BANTAY KANAL — WEEKLY SUMMARY
Barangay {barangay}
Period: {start} to {end}

1. NEW REPORTS THIS WEEK: {new_reports}
{by_category}

   Current status of this week's reports:
{by_status}

2. TOP HOTSPOTS (most reports this week)
{hotspots}

3. OPEN CASES: {open_cases} in total
   Overdue (open for more than 7 days): {overdue_count}
{overdue}

4. RESPONSE
   - Acknowledged within 24 hours: {ack}
   - Cleared this week: {cleared}
   - Cleared within 7 days of verification: {cleared_fast}
   - Average resident rating: {rating}

5. AUTOMATIC SUGGESTIONS VS. OFFICIALS (reports verified this week)
   - AI photo category matched the official: {ai_match}
   - Rules-based urgency matched the official: {rules_match}

Prepared through the Bantay Kanal reporting system for the barangay session.`;

const pct = ({ count, of }: { count: number; of: number }) =>
  of === 0 ? "no data yet" : `${count} of ${of} (${Math.round((count / of) * 100)}%)`;

const bullets = (lines: string[], empty: string) => (lines.length ? lines.map((l) => `   - ${l}`).join("\n") : `   - ${empty}`);

export function renderWeeklySummary(stats: WeeklyStats): string {
  const byCategory = Object.entries(stats.by_category)
    .sort((a, b) => b[1] - a[1])
    .map(([c, n]) => `${CATEGORY_LABELS[c as Category]}: ${n}`);
  const byStatus = (Object.entries(stats.by_status) as [ReportStatus, number][])
    .filter(([, n]) => n > 0)
    .map(([s, n]) => `${STATUS_LABELS[s]}: ${n}`);

  return fillTemplate(WEEKLY_SUMMARY_TEMPLATE, {
    barangay: BARANGAY_NAME.replace(/^Barangay\s+/i, ""),
    start: formatDate(stats.week_start + "T00:00:00+08:00"),
    end: formatDate(stats.week_end + "T00:00:00+08:00"),
    new_reports: stats.new_reports,
    by_category: bullets(byCategory, "No new reports"),
    by_status: bullets(byStatus, "—"),
    hotspots: bullets(
      stats.hotspots.map((h, i) => `${i + 1}. ${h.place} — ${h.count} report${h.count === 1 ? "" : "s"}`),
      "No hotspots this week",
    ),
    open_cases: stats.open_cases,
    overdue_count: stats.overdue.length,
    overdue: bullets(
      stats.overdue.slice(0, 10).map((o) => `${o.tracking_code} · ${o.place} · ${STATUS_LABELS[o.status]} · ${o.days_open} days`),
      "None",
    ),
    ack: pct(stats.acknowledged_within_24h),
    cleared: stats.cleared_this_week,
    cleared_fast: pct(stats.cleared_within_7_days),
    rating: stats.average_rating == null ? "no ratings yet" : `${stats.average_rating} / 5 (${stats.ratings_count} rating${stats.ratings_count === 1 ? "" : "s"})`,
    ai_match: pct(stats.ai_category_match),
    rules_match: pct(stats.rules_urgency_match),
  });
}
