import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClass } from "@/components/ui/button-styles";
import { Filters } from "@/components/dashboard/Filters";
import { StatusBadge } from "@/components/reports/StatusBadge";
import { SuggestedBadge, UrgencyBadge } from "@/components/reports/UrgencyBadge";
import { requireRole } from "@/lib/auth/session";
import { CATEGORIES, CATEGORY_LABELS, STATUSES } from "@/lib/constants";
import { formatDate, timeAgo } from "@/lib/format";
import { byUrgencyThenDate, effectiveCategory, effectiveUrgency, isOverdue } from "@/lib/reports/queries";
import type { Category, Report, ReportStatus } from "@/lib/types";

export const metadata = { title: "Dashboard" };

type Row = Pick<
  Report,
  | "id" | "tracking_code" | "status" | "purok" | "landmark" | "created_at" | "verified_at" | "category"
  | "reported_category" | "ai_category" | "ai_status" | "ai_is_waste" | "urgency" | "auto_urgency" | "flood_risk" | "privacy_flag"
> & { reporter: { full_name: string } | null };

const OPEN: ReportStatus[] = ["submitted", "verified", "scheduled"];

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; purok?: string; category?: string; q?: string }>;
}) {
  const { supabase } = await requireRole(["official", "admin"]);
  const params = await searchParams;

  let query = supabase
    .from("reports")
    .select(
      "id, tracking_code, status, purok, landmark, created_at, verified_at, category, reported_category, ai_category, ai_status, ai_is_waste, urgency, auto_urgency, flood_risk, privacy_flag, reporter:profiles!reports_reporter_id_fkey(full_name)",
    )
    .order("created_at", { ascending: false })
    .limit(500);

  const status = params.status ?? "";
  if (STATUSES.includes(status as ReportStatus)) query = query.eq("status", status);
  else if (status !== "all") query = query.in("status", OPEN);
  if (params.purok) query = query.eq("purok", params.purok);
  if (params.q) query = query.ilike("tracking_code", `%${params.q}%`);

  const { data, error } = await query.returns<Row[]>();
  let rows = (data ?? []).sort(byUrgencyThenDate);
  // Category filter uses the category officials see (verified, else AI, else resident's).
  if (params.category && CATEGORIES.includes(params.category as Category)) {
    rows = rows.filter((r) => effectiveCategory(r) === params.category);
  }

  // Summary counts for all open reports (independent of filters).
  const { data: openRows } = await supabase
    .from("reports")
    .select("status, created_at, verified_at")
    .in("status", OPEN)
    .returns<Pick<Report, "status" | "created_at" | "verified_at">[]>();
  const open = openRows ?? [];
  const stats = [
    { label: "To verify", value: open.filter((r) => r.status === "submitted").length, href: "?status=submitted" },
    { label: "Verified", value: open.filter((r) => r.status === "verified").length, href: "?status=verified" },
    { label: "Scheduled", value: open.filter((r) => r.status === "scheduled").length, href: "?status=scheduled" },
    { label: "Overdue", value: open.filter((r) => isOverdue(r)).length, href: "", danger: true },
  ];

  return (
    <div>
      <PageHeader
        title="Reports dashboard"
        description="Highest urgency first. Values marked with ? are automatic suggestions until you verify them."
        actions={<Link href="/dashboard/map" className={buttonClass("secondary")}>🗺️ Hotspot map</Link>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <Link
            key={s.label}
            href={s.href || "?"}
            className={`rounded-xl border bg-white p-4 shadow-sm hover:border-brand-500 ${s.danger && s.value > 0 ? "border-red-300" : "border-gray-200"}`}
          >
            <p className="text-xs font-medium text-gray-500">{s.label}</p>
            <p className={`text-2xl font-bold ${s.danger && s.value > 0 ? "text-red-600" : "text-brand-900"}`}>{s.value}</p>
          </Link>
        ))}
      </div>

      <Suspense>
        <Filters />
      </Suspense>

      {error && <p className="text-sm text-red-600">Could not load reports. Please refresh.</p>}
      {!error && rows.length === 0 && (
        <EmptyState title="No reports match these filters" text="Try clearing the filters or choosing “All, including closed”." />
      )}

      {rows.length > 0 && (
        <>
          {/* Phones: cards */}
          <ul className="space-y-3 md:hidden">
            {rows.map((r) => {
              const suggested = r.status === "submitted";
              return (
                <li key={r.id}>
                  <Link href={`/dashboard/reports/${r.id}`} className="block rounded-xl border border-gray-200 bg-white p-4 shadow-sm active:bg-gray-50">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-sm font-bold text-brand-900">{r.tracking_code}</p>
                        <p className="truncate text-sm font-semibold">{CATEGORY_LABELS[effectiveCategory(r)]}</p>
                        <p className="truncate text-xs text-gray-500">{[r.landmark, r.purok].filter(Boolean).join(", ")}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <StatusBadge status={r.status} />
                        <UrgencyBadge value={effectiveUrgency(r) || null} suggested={suggested} />
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                      <span>{timeAgo(r.created_at)}</span>
                      {suggested && <SuggestedBadge />}
                      {isOverdue(r) && <span className="font-semibold text-red-600">Overdue</span>}
                      {r.ai_is_waste === false && <span className="font-semibold text-amber-700">AI: may not be waste</span>}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* Tablets and computers: table */}
          <div className="hidden overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3">Urgency</th>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Reported</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rows.map((r) => {
                  const suggested = r.status === "submitted";
                  return (
                    <tr key={r.id} className={`hover:bg-brand-50/50 ${isOverdue(r) ? "bg-red-50/60" : ""}`}>
                      <td className="px-4 py-3">
                        <UrgencyBadge value={effectiveUrgency(r) || null} suggested={suggested} />
                      </td>
                      <td className="px-4 py-3">
                        <Link href={`/dashboard/reports/${r.id}`} className="font-mono font-semibold text-brand-700 hover:underline">
                          {r.tracking_code}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <div>{CATEGORY_LABELS[effectiveCategory(r)]}</div>
                        <div className="mt-0.5 flex flex-wrap gap-1">
                          {suggested && <SuggestedBadge />}
                          {r.ai_is_waste === false && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">May not be waste</span>
                          )}
                          {r.privacy_flag && (
                            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-700">Faces/plates</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-700">{[r.landmark, r.purok].filter(Boolean).join(", ")}</td>
                      <td className="px-4 py-3 text-gray-600">
                        <div>{formatDate(r.created_at)}</div>
                        <div className="text-xs text-gray-400">{r.reporter?.full_name}</div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={r.status} />
                        {isOverdue(r) && <div className="mt-1 text-xs font-semibold text-red-600">Overdue</div>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
