import { STATUS_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import type { ReportStatus } from "@/lib/types";
import { STATUS_COLORS } from "./StatusBadge";

type Entry = { status: ReportStatus; created_at: string; note?: string | null };

const FLOW: ReportStatus[] = ["submitted", "verified", "scheduled", "cleared"];

/** Vertical timeline. Upcoming steps are shown greyed out so residents know what comes next. */
export function StatusTimeline({ history, current }: { history: Entry[]; current: ReportStatus }) {
  const sorted = [...history].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const done = new Set(sorted.map((h) => h.status));
  const upcoming = current === "rejected" ? [] : FLOW.filter((s) => !done.has(s));

  return (
    <ol className="relative ml-2 border-l-2 border-gray-200">
      {sorted.map((h, i) => (
        <li key={`${h.status}-${i}`} className="mb-3 ml-4">
          <span
            className="absolute -left-[7px] mt-1 h-3 w-3 rounded-full ring-2 ring-white"
            style={{ background: STATUS_COLORS[h.status] }}
          />
          <p className="text-sm font-semibold text-gray-900">{STATUS_LABELS[h.status]}</p>
          <p className="text-xs text-gray-500">{formatDateTime(h.created_at)}</p>
          {h.note && <p className="mt-0.5 text-xs text-gray-600">{h.note}</p>}
        </li>
      ))}
      {upcoming.map((s) => (
        <li key={s} className="mb-3 ml-4 opacity-50">
          <span className="absolute -left-[7px] mt-1 h-3 w-3 rounded-full bg-gray-300 ring-2 ring-white" />
          <p className="text-sm text-gray-600">{STATUS_LABELS[s]}</p>
          <p className="text-xs text-gray-400">Waiting</p>
        </li>
      ))}
    </ol>
  );
}
