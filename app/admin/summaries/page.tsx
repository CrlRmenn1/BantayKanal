import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClass } from "@/components/ui/button-styles";
import { DeleteSummaryButton, GenerateSummaryButton } from "@/components/admin/SummaryActions";
import { requireRole } from "@/lib/auth/session";
import { formatDate, formatDateTime } from "@/lib/format";
import type { WeeklySummary } from "@/lib/types";

export const metadata = { title: "Weekly summaries" };

type Row = WeeklySummary & { author: { full_name: string } | null };

export default async function SummariesPage() {
  const { supabase } = await requireRole(["admin"]);
  const { data, error } = await supabase
    .from("weekly_summaries")
    .select("*, author:profiles(full_name)")
    .order("created_at", { ascending: false })
    .returns<Row[]>();
  const summaries = data ?? [];

  return (
    <div>
      <PageHeader
        title="Weekly summaries"
        description="A one-page summary of the last 7 days for the barangay session: hotspots, open and overdue cases, and response times."
        actions={<GenerateSummaryButton />}
      />
      {error && <p className="text-sm text-red-600">Could not load summaries.</p>}
      {!error && summaries.length === 0 && (
        <EmptyState title="No summaries yet" text="Click “Generate weekly summary” to create the first one." />
      )}
      <ul className="space-y-3">
        {summaries.map((s, i) => (
          <li key={s.id} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <details open={i === 0}>
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
                <span>
                  <span className="font-semibold text-brand-900">
                    {formatDate(s.week_start)} – {formatDate(s.week_end)}
                  </span>
                  <span className="block text-xs text-gray-500">
                    Generated {formatDateTime(s.created_at)} by {s.author?.full_name ?? "—"}
                  </span>
                </span>
              </summary>
              <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-lg bg-gray-50 p-3 font-mono text-xs leading-relaxed text-gray-800 sm:text-sm">
                {s.content}
              </pre>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={`/admin/summaries/${s.id}`} target="_blank" className={buttonClass("secondary", "!px-3 !py-1.5")}>
                  🖨️ Print / PDF
                </Link>
                <DeleteSummaryButton id={s.id} />
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
