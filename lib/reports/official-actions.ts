"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActiveProfile } from "@/lib/auth/session";
import { fail, type ActionState } from "@/lib/action-state";
import { CATEGORIES, PHOTO_BUCKET } from "@/lib/constants";
import { buildFormalReport } from "@/lib/templates/formal-report";
import { MAX_PHOTO_BYTES } from "@/lib/validation/report";
import { phToday } from "@/lib/format";
import type { Report, ReportStatus } from "@/lib/types";

const STAFF = ["official", "admin"] as const;

async function staffSession() {
  return getActiveProfile([...STAFF]);
}

function refresh(reportId: string) {
  revalidatePath(`/dashboard/reports/${reportId}`);
  revalidatePath("/dashboard");
  revalidatePath("/my-reports");
}

async function loadReport(supabase: NonNullable<Awaited<ReturnType<typeof staffSession>>>["supabase"], id: string) {
  const { data } = await supabase.from("reports").select("*").eq("id", id).single<Report>();
  return data;
}

async function addHistory(
  supabase: NonNullable<Awaited<ReturnType<typeof staffSession>>>["supabase"],
  reportId: string,
  status: ReportStatus,
  userId: string,
  note: string,
) {
  await supabase.from("report_status_history").insert({ report_id: reportId, status, changed_by: userId, note });
}

const idSchema = z.uuid();

// ---------------------------------------------------------------------------
// Verify: confirm or correct the AI category and the rules' urgency.
// ---------------------------------------------------------------------------
const verifySchema = z.object({
  report_id: idSchema,
  category: z.enum(CATEGORIES, { error: "Choose a category" }),
  urgency: z.coerce.number().int().min(1, "Choose urgency 1–5").max(5),
});

export async function verifyReport(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await staffSession();
  if (!session) return fail("Only barangay officials can verify reports.");
  const { supabase, user, profile } = session;

  const parsed = verifySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Please fix the highlighted fields.", z.flattenError(parsed.error).fieldErrors);
  const { report_id, category, urgency } = parsed.data;

  const report = await loadReport(supabase, report_id);
  if (!report) return fail("Report not found.");
  if (report.status !== "submitted") return fail("This report was already handled. Refresh the page.");

  // Log every change from the automatic suggestions (measures AI / rules accuracy).
  const corrections = [];
  if (report.ai_status === "done" && report.ai_category && report.ai_category !== category) {
    corrections.push({ field: "category", source: "ai", auto_value: report.ai_category, official_value: category });
  }
  if (report.auto_urgency != null && report.auto_urgency !== urgency) {
    corrections.push({ field: "urgency", source: "rules", auto_value: String(report.auto_urgency), official_value: String(urgency) });
  }
  if (corrections.length) {
    await supabase
      .from("triage_corrections")
      .insert(corrections.map((c) => ({ ...c, report_id, corrected_by: user.id })));
  }

  const draft = buildFormalReport(report, { category, urgency, officialName: profile.full_name || "Barangay Official" });
  const { error } = await supabase
    .from("reports")
    .update({
      status: "verified",
      category,
      urgency,
      verified_by: user.id,
      verified_at: new Date().toISOString(),
      draft_report: draft,
    })
    .eq("id", report_id)
    .eq("status", "submitted");
  if (error) return fail("Could not verify the report. Please try again.");

  const changed = corrections.length ? ` (corrected ${corrections.map((c) => c.field).join(" and ")})` : "";
  await addHistory(supabase, report_id, "verified", user.id, `Verified by ${profile.full_name || "an official"}${changed}`);
  refresh(report_id);
  return { ok: true, message: "Report verified. A formal report draft was created." };
}

// ---------------------------------------------------------------------------
// Reject with a reason (wrong photo, duplicate, outside the barangay…).
// ---------------------------------------------------------------------------
const rejectSchema = z.object({
  report_id: idSchema,
  reason: z.string().trim().min(5, "Give a short reason (at least 5 characters)").max(300),
});

export async function rejectReport(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await staffSession();
  if (!session) return fail("Only barangay officials can reject reports.");
  const parsed = rejectSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Please give a reason.", z.flattenError(parsed.error).fieldErrors);
  const { supabase, user } = session;

  const report = await loadReport(supabase, parsed.data.report_id);
  if (!report) return fail("Report not found.");
  if (report.status === "cleared" || report.status === "rejected") return fail("This report is already closed.");

  const { error } = await supabase
    .from("reports")
    .update({ status: "rejected", rejection_reason: parsed.data.reason })
    .eq("id", report.id);
  if (error) return fail("Could not reject the report.");
  await addHistory(supabase, report.id, "rejected", user.id, parsed.data.reason);
  refresh(report.id);
  return { ok: true, message: "Report rejected. The resident can see the reason." };
}

// ---------------------------------------------------------------------------
// Schedule (or reschedule) the cleanup.
// ---------------------------------------------------------------------------
const scheduleSchema = z.object({
  report_id: idSchema,
  scheduled_date: z.iso.date("Choose a date"),
  crew: z.string().trim().min(2, "Name the crew or person in charge").max(120),
});

export async function scheduleCleanup(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await staffSession();
  if (!session) return fail("Only barangay officials can schedule cleanups.");
  const parsed = scheduleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Please fix the highlighted fields.", z.flattenError(parsed.error).fieldErrors);
  const { supabase, user } = session;
  const { report_id, scheduled_date, crew } = parsed.data;

  if (scheduled_date < phToday()) return fail("The cleanup date cannot be in the past.", { scheduled_date: ["Pick today or a later date"] });

  const report = await loadReport(supabase, report_id);
  if (!report) return fail("Report not found.");
  if (report.status !== "verified" && report.status !== "scheduled") {
    return fail("Verify the report before scheduling a cleanup.");
  }
  const rescheduling = report.status === "scheduled";

  const { error: cleanupError } = await supabase
    .from("cleanups")
    .upsert({ report_id, scheduled_date, crew, assigned_by: user.id }, { onConflict: "report_id" });
  if (cleanupError) return fail("Could not save the schedule.");

  if (!rescheduling) {
    const { error } = await supabase.from("reports").update({ status: "scheduled" }).eq("id", report_id);
    if (error) return fail("Could not update the report status.");
  }
  await addHistory(
    supabase,
    report_id,
    "scheduled",
    user.id,
    `${rescheduling ? "Rescheduled" : "Cleanup scheduled"} for ${scheduled_date} (crew: ${crew})`,
  );
  refresh(report_id);
  return { ok: true, message: rescheduling ? "Cleanup rescheduled." : "Cleanup scheduled." };
}

// ---------------------------------------------------------------------------
// Mark cleared — only with an after photo.
// ---------------------------------------------------------------------------
export async function markCleared(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await staffSession();
  if (!session) return fail("Only barangay officials can mark reports cleared.");
  const { supabase, user } = session;

  const reportId = idSchema.safeParse(formData.get("report_id"));
  if (!reportId.success) return fail("Invalid report.");
  const photo = formData.get("after_photo");
  if (!(photo instanceof File) || photo.size === 0) {
    return fail("An after photo is required to close the case.", { after_photo: ["Add the after photo"] });
  }
  if (!photo.type.startsWith("image/") || photo.size > MAX_PHOTO_BYTES) {
    return fail("The after photo must be an image under 2 MB.", { after_photo: ["Invalid photo"] });
  }

  const report = await loadReport(supabase, reportId.data);
  if (!report) return fail("Report not found.");
  if (report.status !== "scheduled") return fail("Schedule the cleanup before marking it cleared.");

  const path = `${report.reporter_id}/${report.id}/after.jpg`;
  const upload = await supabase.storage.from(PHOTO_BUCKET).upload(path, photo, { contentType: photo.type, upsert: true });
  if (upload.error) return fail("Could not upload the after photo. Please try again.");

  const clearedAt = new Date().toISOString();
  const { error: cleanupError } = await supabase
    .from("cleanups")
    .update({ after_photo_path: path, cleared_at: clearedAt })
    .eq("report_id", report.id);
  if (cleanupError) return fail("Could not save the cleanup.");

  const { error } = await supabase.from("reports").update({ status: "cleared" }).eq("id", report.id);
  if (error) return fail("Could not update the report status.");
  await addHistory(supabase, report.id, "cleared", user.id, "Cleared — after photo uploaded");
  refresh(report.id);
  return { ok: true, message: "Case cleared. The resident can now see the after photo and rate the service." };
}

// ---------------------------------------------------------------------------
// Edit the formal report text.
// ---------------------------------------------------------------------------
const draftSchema = z.object({
  report_id: idSchema,
  draft_report: z.string().trim().min(20, "The report is too short").max(5000),
});

export async function saveDraftReport(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await staffSession();
  if (!session) return fail("Only barangay officials can edit formal reports.");
  const parsed = draftSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Please fix the report text.", z.flattenError(parsed.error).fieldErrors);

  const { error } = await session.supabase
    .from("reports")
    .update({ draft_report: parsed.data.draft_report })
    .eq("id", parsed.data.report_id);
  if (error) return fail("Could not save the formal report.");
  refresh(parsed.data.report_id);
  return { ok: true, message: "Formal report saved." };
}

/** Rebuild the formal report from the template (e.g. after switching language). */
export async function regenerateDraftReport(reportId: string, language: "en" | "fil"): Promise<ActionState> {
  const session = await staffSession();
  if (!session) return fail("Only barangay officials can edit formal reports.");
  const report = await loadReport(session.supabase, reportId);
  if (!report || !report.category || !report.urgency) return fail("Verify the report first.");

  const draft = buildFormalReport(
    { ...report, report_language: language },
    { category: report.category, urgency: report.urgency, officialName: session.profile.full_name || "Barangay Official" },
  );
  const { error } = await session.supabase
    .from("reports")
    .update({ draft_report: draft, report_language: language })
    .eq("id", reportId);
  if (error) return fail("Could not rebuild the formal report.");
  refresh(reportId);
  return { ok: true, message: language === "fil" ? "Formal report rebuilt in Filipino." : "Formal report rebuilt in English." };
}
