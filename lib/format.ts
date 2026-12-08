const TZ = "Asia/Manila";

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: TZ }).format(new Date(value));
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: TZ }).format(
    new Date(value),
  );
}

/** "3 days ago", "5 hours ago" … */
export function timeAgo(value: string | Date): string {
  const diff = Date.now() - new Date(value).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export function locationText(r: { landmark: string | null; purok: string; latitude: number | null; longitude: number | null }) {
  const parts = [r.landmark?.trim(), r.purok].filter(Boolean);
  if (parts.length) return parts.join(", ");
  if (r.latitude != null && r.longitude != null) return `${r.latitude.toFixed(5)}, ${r.longitude.toFixed(5)}`;
  return "—";
}

/** Today's date in the Philippines as YYYY-MM-DD. */
export function phToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}
