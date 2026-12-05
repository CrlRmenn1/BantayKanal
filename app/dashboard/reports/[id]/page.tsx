import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { StatusBadge, STATUS_COLORS } from "@/components/reports/StatusBadge";
import { StatusTimeline } from "@/components/reports/StatusTimeline";
import { SuggestedBadge, UrgencyBadge } from "@/components/reports/UrgencyBadge";
import { AiPanel } from "@/components/ai/AiPanel";
import { LazyMiniMap } from "@/components/map/LazyMaps";
import { ClearForm, RejectForm, ScheduleForm, VerifyForm } from "@/components/dashboard/CaseActions";
import { FormalReportEditor } from "@/components/dashboard/FormalReportEditor";
import { AdminDeleteReport } from "@/components/admin/AdminDeleteReport";
import { requireRole } from "@/lib/auth/session";
import { signedUrls } from "@/lib/storage";
import { BLOCKAGE_LABELS, CATEGORY_LABELS, FLOOD_RISK_LABELS, PILE_LABELS } from "@/lib/constants";
import { formatDate, formatDateTime, locationText, phToday } from "@/lib/format";
import { isOverdue } from "@/lib/reports/queries";
import type { Cleanup, Profile, Rating, Report, StatusHistory } from "@/lib/types";

export const metadata = { title: "Report details" };

type Detail = Report & {
  reporter: Pick<Profile, "full_name" | "contact_number" | "purok"> | null;
  report_status_history: (StatusHistory & { actor: Pick<Profile, "full_name"> | null })[];
  cleanups: Cleanup | null;
  ratings: Rating | null;
};

function Photo({ url, alt }: { url: string | null | undefined; alt: string }) {
  if (!url) {
    return <div className="grid h-56 place-items-center rounded-lg bg-gray-100 text-sm text-gray-500">Photo unavailable</div>;
  }
  return (
    <a href={url} target="_blank" rel="noreferrer">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={alt} className="h-56 w-full rounded-lg object-cover sm:h-72" />
    </a>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-gray-100 py-1.5 text-sm last:border-0">
      <dt className="text-gray-500">{label}</dt>
      <dd className="text-right font-medium text-gray-900">{children}</dd>
    </div>
  );
}

export default async function ReportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireRole(["official", "admin"]);

  const { data: r } = await supabase
    .from("reports")
    .select(
      "*, reporter:profiles!reports_reporter_id_fkey(full_name, contact_number, purok), report_status_history(*, actor:profiles(full_name)), cleanups(*), ratings(*)",
    )
    .eq("id", id)
    .maybeSingle<Detail>();
  if (!r) notFound();

  const urls = await signedUrls(supabase, [r.photo_path, r.cleanups?.after_photo_path]);
  const before = urls.get(r.photo_path) ?? null;
  const after = r.cleanups?.after_photo_path ? urls.get(r.cleanups.after_photo_path) : null;
  const unverified = r.status === "submitted";
  const suggestedCategory = r.ai_status === "done" && r.ai_category && r.ai_is_waste !== false ? r.ai_category : r.reported_category;
  const history = r.report_status_history.map((h) => ({
    ...h,
    note: [h.note, h.actor?.full_name && !h.note?.includes(h.actor.full_name) ? `— ${h.actor.full_name}` : null]
      .filter(Boolean)
      .join(" "),
  }));

  return (
    <div className="space-y-5">
      <div>
        <Link href="/dashboard" className="text-sm font-semibold text-brand-700 hover:underline">← All reports</Link>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <h1 className="font-mono text-2xl font-bold text-brand-900">{r.tracking_code}</h1>
          <StatusBadge status={r.status} />
          <UrgencyBadge value={r.urgency ?? r.auto_urgency} suggested={unverified} />
          {unverified && <SuggestedBadge />}
          {isOverdue(r) && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">Overdue</span>}
        </div>
        <p className="mt-1 text-sm text-gray-600">
          {CATEGORY_LABELS[r.category ?? r.reported_category]} · {locationText(r)} · reported {formatDateTime(r.created_at)}
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Left: evidence */}
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-xs font-semibold uppercase text-gray-500">Before</p>
                <Photo url={before} alt="Before photo" />
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold uppercase text-gray-500">{after ? "After" : "Location"}</p>
                {after ? (
                  <Photo url={after} alt="After photo" />
                ) : r.latitude != null && r.longitude != null ? (
                  <LazyMiniMap lat={r.latitude} lng={r.longitude} color={STATUS_COLORS[r.status]} />
                ) : (
                  <div className="grid h-56 place-items-center rounded-lg bg-gray-100 p-4 text-center text-sm text-gray-600">
                    No GPS pin. Landmark: {r.landmark || "—"}
                  </div>
                )}
              </div>
            </div>
            {r.privacy_flag && (
              <p className="mt-3 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
                The resident says this photo shows faces or plate numbers. Blur them before sharing it outside the barangay.
              </p>
            )}
            {r.note && <p className="mt-3 text-sm text-gray-800">“{r.note}”</p>}
          </Card>

          <AiPanel
            reportId={r.id}
            photoUrl={before}
            canRun={r.status === "submitted"}
            ai={{
              ai_status: r.ai_status,
              ai_category: r.ai_category,
              ai_is_waste: r.ai_is_waste,
              ai_confidence: r.ai_confidence,
              ai_scores: r.ai_scores,
              ai_model: r.ai_model,
            }}
          />

          <Card>
            <h2 className="mb-2 font-semibold text-brand-900">Resident&apos;s checklist &amp; triage</h2>
            <dl>
              <Fact label="Resident chose">{CATEGORY_LABELS[r.reported_category]}</Fact>
              <Fact label="Drain blocked">{BLOCKAGE_LABELS[r.blockage]}</Fact>
              <Fact label="Water pooling">{r.water_pooling ? "Yes" : "No"}</Fact>
              <Fact label="Amount of garbage">{PILE_LABELS[r.pile_size]}</Fact>
              <Fact label="Near a waterway">{r.near_waterway ? "Yes" : "No"}</Fact>
              <Fact label="Suggested urgency">
                <UrgencyBadge value={r.auto_urgency} suggested />
              </Fact>
              <Fact label="Flood risk">{r.flood_risk ? FLOOD_RISK_LABELS[r.flood_risk] : "—"}</Fact>
            </dl>
            {r.triage_reason && <p className="mt-2 text-xs text-gray-600">Why: {r.triage_reason}</p>}
          </Card>

          {r.draft_report && (
            <Card>
              <h2 className="mb-3 font-semibold text-brand-900">Formal report</h2>
              <FormalReportEditor reportId={r.id} text={r.draft_report} language={r.report_language} />
            </Card>
          )}
        </div>

        {/* Right: actions and timeline */}
        <div className="space-y-5">
          <Card>
            <h2 className="mb-3 font-semibold text-brand-900">Next step</h2>
            {r.status === "submitted" && (
              <div className="space-y-3">
                <VerifyForm
                  reportId={r.id}
                  suggestedCategory={suggestedCategory}
                  suggestedUrgency={r.auto_urgency}
                  categorySource={suggestedCategory === r.reported_category && r.ai_category !== r.reported_category ? "resident" : "ai"}
                />
                <RejectForm reportId={r.id} />
              </div>
            )}
            {r.status === "verified" && (
              <div className="space-y-3">
                <ScheduleForm reportId={r.id} today={phToday()} />
                <RejectForm reportId={r.id} />
              </div>
            )}
            {r.status === "scheduled" && (
              <div className="space-y-4">
                <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900">
                  Scheduled for <strong>{formatDate(r.cleanups?.scheduled_date)}</strong> · {r.cleanups?.crew}
                </p>
                <ClearForm reportId={r.id} />
                <details>
                  <summary className="cursor-pointer text-sm font-semibold text-brand-700">Change schedule</summary>
                  <div className="mt-3">
                    <ScheduleForm reportId={r.id} current={r.cleanups} today={phToday()} />
                  </div>
                </details>
                <RejectForm reportId={r.id} />
              </div>
            )}
            {r.status === "cleared" && (
              <div className="space-y-2 text-sm">
                <p className="rounded-lg bg-green-50 p-2 text-green-800">
                  Cleared on {formatDateTime(r.cleanups?.cleared_at)} by {r.cleanups?.crew}.
                </p>
                {r.ratings ? (
                  <p>
                    Resident rating: <span className="text-amber-500">{"★".repeat(r.ratings.score)}</span>
                    <span className="text-gray-300">{"★".repeat(5 - r.ratings.score)}</span>
                    {r.ratings.comment && <span className="block text-xs text-gray-600">“{r.ratings.comment}”</span>}
                  </p>
                ) : (
                  <p className="text-gray-500">The resident has not rated this yet.</p>
                )}
              </div>
            )}
            {r.status === "rejected" && (
              <p className="rounded-lg bg-gray-100 p-2 text-sm text-gray-700">Rejected: {r.rejection_reason}</p>
            )}
          </Card>

          <Card>
            <h2 className="mb-2 font-semibold text-brand-900">Reporter</h2>
            <dl>
              <Fact label="Name">{r.reporter?.full_name || "—"}</Fact>
              <Fact label="Mobile">{r.reporter?.contact_number || "—"}</Fact>
              <Fact label="Purok">{r.reporter?.purok || "—"}</Fact>
            </dl>
          </Card>

          <Card>
            <h2 className="mb-3 font-semibold text-brand-900">Timeline</h2>
            <StatusTimeline history={history} current={r.status} />
          </Card>

          {profile.role === "admin" && (
            <Card>
              <h2 className="mb-2 font-semibold text-red-700">Admin</h2>
              <AdminDeleteReport reportId={r.id} code={r.tracking_code} />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
