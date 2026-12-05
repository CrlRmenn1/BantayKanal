import { STATUS_LABELS } from "@/lib/constants";
import type { ReportStatus } from "@/lib/types";

const styles: Record<ReportStatus, string> = {
  submitted: "bg-sky-100 text-sky-800 ring-sky-200",
  verified: "bg-violet-100 text-violet-800 ring-violet-200",
  scheduled: "bg-amber-100 text-amber-900 ring-amber-200",
  cleared: "bg-green-100 text-green-800 ring-green-200",
  rejected: "bg-gray-200 text-gray-700 ring-gray-300",
};

export const STATUS_COLORS: Record<ReportStatus, string> = {
  submitted: "#0284c7",
  verified: "#7c3aed",
  scheduled: "#d97706",
  cleared: "#16a34a",
  rejected: "#6b7280",
};

export function StatusBadge({ status }: { status: ReportStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${styles[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}
