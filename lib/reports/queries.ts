import type { Category, Report } from "@/lib/types";

/** The urgency to sort and show: the official's value once verified, otherwise the rules' suggestion. */
export function effectiveUrgency(r: Pick<Report, "urgency" | "auto_urgency">): number {
  return r.urgency ?? r.auto_urgency ?? 0;
}

/** The category to show: official's value, else AI suggestion, else what the resident chose. */
export function effectiveCategory(r: Pick<Report, "category" | "ai_category" | "ai_status" | "reported_category">): Category {
  return r.category ?? (r.ai_status === "done" && r.ai_category ? r.ai_category : r.reported_category);
}

const DAY = 24 * 60 * 60 * 1000;

/** Open too long: not acknowledged within 1 day, or verified/scheduled for more than 7 days. */
export function isOverdue(r: Pick<Report, "status" | "created_at" | "verified_at">, now = Date.now()): boolean {
  const age = now - new Date(r.created_at).getTime();
  if (r.status === "submitted") return age > DAY;
  if (r.status === "verified" || r.status === "scheduled") {
    return now - new Date(r.verified_at ?? r.created_at).getTime() > 7 * DAY;
  }
  return false;
}

/** Highest urgency first, then oldest first (waiting longest). */
export function byUrgencyThenDate<T extends Pick<Report, "urgency" | "auto_urgency" | "created_at">>(a: T, b: T) {
  return effectiveUrgency(b) - effectiveUrgency(a) || a.created_at.localeCompare(b.created_at);
}
