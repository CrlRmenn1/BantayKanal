import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClass } from "@/components/ui/button-styles";
import { StatusBadge } from "@/components/reports/StatusBadge";
import { StatusTimeline } from "@/components/reports/StatusTimeline";
import { DeleteReportButton, RatingForm } from "@/components/reports/ResidentReportActions";
import { requireRole } from "@/lib/auth/session";
import { signedUrls } from "@/lib/storage";
import { CATEGORY_LABELS } from "@/lib/constants";
import { formatDate, locationText } from "@/lib/format";
import type { Cleanup, Rating, Report, StatusHistory } from "@/lib/types";

export const metadata = { title: "My reports" };

type Row = Report & {
  report_status_history: StatusHistory[];
  cleanups: Cleanup | null;
  ratings: Rating | null;
};

export default async function MyReportsPage() {
  const { supabase, user } = await requireRole(["resident"]);
  const { data, error } = await supabase
    .from("reports")
    .select("*, report_status_history(*), cleanups(*), ratings(*)")
    .eq("reporter_id", user.id)
    .order("created_at", { ascending: false })
    .returns<Row[]>();

  const reports = data ?? [];
  const urls = await signedUrls(
    supabase,
    reports.flatMap((r) => [r.photo_path, r.cleanups?.after_photo_path]),
  );

  return (
    <div>
      <PageHeader
        title="My reports"
        description="Follow each report from submission to cleanup."
        actions={<Link href="/report/new" className={buttonClass("primary")}>+ New report</Link>}
      />
      {error && <p className="text-sm text-red-600">Could not load your reports. Please refresh the page.</p>}
      {!error && reports.length === 0 && (
        <EmptyState
          title="No reports yet"
          text="See a clogged drain or a pile of garbage? Send your first report."
          action={<Link href="/report/new" className={buttonClass("primary")}>Report a problem</Link>}
        />
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {reports.map((r) => {
          const before = urls.get(r.photo_path);
          const after = r.cleanups?.after_photo_path ? urls.get(r.cleanups.after_photo_path) : null;
          return (
            <article key={r.id} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-sm font-bold text-brand-900">{r.tracking_code}</p>
                  <p className="text-sm font-semibold text-gray-800">{CATEGORY_LABELS[r.category ?? r.reported_category]}</p>
                  <p className="text-xs text-gray-500">
                    {locationText(r)} · {formatDate(r.created_at)}
                  </p>
                </div>
                <StatusBadge status={r.status} />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <figure>
                  {before ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={before} alt="Before" className="h-32 w-full rounded-lg object-cover" />
                  ) : (
                    <div className="grid h-32 place-items-center rounded-lg bg-gray-100 text-xs text-gray-500">Photo unavailable</div>
                  )}
                  <figcaption className="mt-1 text-xs text-gray-500">Before</figcaption>
                </figure>
                {r.status === "cleared" && (
                  <figure>
                    {after ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={after} alt="After cleanup" className="h-32 w-full rounded-lg object-cover" />
                    ) : (
                      <div className="grid h-32 place-items-center rounded-lg bg-gray-100 text-xs text-gray-500">Photo unavailable</div>
                    )}
                    <figcaption className="mt-1 text-xs text-gray-500">After</figcaption>
                  </figure>
                )}
              </div>

              {r.note && <p className="mt-3 text-sm text-gray-700">“{r.note}”</p>}
              {r.status === "rejected" && r.rejection_reason && (
                <p className="mt-2 rounded-lg bg-gray-100 p-2 text-xs text-gray-700">Reason: {r.rejection_reason}</p>
              )}
              {r.cleanups && r.status === "scheduled" && (
                <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
                  Cleanup scheduled for {formatDate(r.cleanups.scheduled_date)}
                </p>
              )}

              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-semibold text-brand-700">Status timeline</summary>
                <div className="mt-3">
                  <StatusTimeline history={r.report_status_history} current={r.status} />
                </div>
              </details>

              <div className="mt-3 space-y-2">
                {r.status === "cleared" && (
                  <RatingForm reportId={r.id} existing={r.ratings ? { score: r.ratings.score, comment: r.ratings.comment } : null} />
                )}
                {r.status === "submitted" && (
                  <div className="flex justify-end">
                    <DeleteReportButton reportId={r.id} code={r.tracking_code} />
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
