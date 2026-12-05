"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActiveProfile } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { fail, type ActionState } from "@/lib/action-state";
import { createOfficialSchema, updateProfileSchema } from "@/lib/validation/admin";
import { removeReportPhotos } from "@/lib/storage";
import { computeWeeklyStats, type SummaryCorrection, type SummaryReport } from "@/lib/summary/stats";
import { renderWeeklySummary } from "@/lib/templates/weekly-summary";

const adminSession = () => getActiveProfile(["admin"]);

// ---------------------------------------------------------------------------
// Official accounts
// ---------------------------------------------------------------------------

/** Creates a login for a barangay official. Uses the service role key (server only). */
export async function createOfficial(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return fail("Only the barangay admin can create official accounts.");
  const parsed = createOfficialSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Please fix the highlighted fields.", z.flattenError(parsed.error).fieldErrors);
  const { email, password, full_name, purok, contact_number, role } = parsed.data;

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return fail("The server is missing SUPABASE_SERVICE_ROLE_KEY. Add it to the environment variables.");
  }

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true, // the admin vouches for this email
    user_metadata: { full_name, purok, contact_number },
  });
  if (error || !data.user) {
    const exists = error?.code === "email_exists" || error?.message.toLowerCase().includes("already");
    return fail(exists ? "An account with this email already exists." : `Could not create the account: ${error?.message ?? "unknown error"}`);
  }

  // The sign-up trigger created the profile as 'resident'; promote it.
  const { error: roleError } = await admin
    .from("profiles")
    .update({ role, purok: purok || null, contact_number: contact_number || null })
    .eq("id", data.user.id);
  if (roleError) {
    await admin.auth.admin.deleteUser(data.user.id);
    return fail("Could not set the account role. Nothing was created; please try again.");
  }

  revalidatePath("/admin/users");
  return { ok: true, message: `${role === "admin" ? "Admin" : "Official"} account created for ${full_name}. Share the temporary password privately.` };
}

/** Edits a user's name, purok and contact number. */
export async function updateUserProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return fail("Only the barangay admin can edit accounts.");
  const parsed = updateProfileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Please fix the highlighted fields.", z.flattenError(parsed.error).fieldErrors);
  const { id, full_name, purok, contact_number } = parsed.data;

  const { error, count } = await session.supabase
    .from("profiles")
    .update({ full_name, purok: purok || null, contact_number: contact_number || null }, { count: "exact" })
    .eq("id", id);
  if (error || !count) return fail("Could not save the changes.");
  revalidatePath("/admin/users");
  return { ok: true, message: "Account updated." };
}

/** Deactivates or reactivates an account. Deactivated users are signed out and blocked. */
export async function setUserActive(userId: string, active: boolean): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return fail("Only the barangay admin can change account status.");
  if (!z.uuid().safeParse(userId).success) return fail("Invalid account.");
  if (userId === session.user.id && !active) return fail("You cannot deactivate your own account.");

  const { error, count } = await session.supabase
    .from("profiles")
    .update({ is_active: active }, { count: "exact" })
    .eq("id", userId);
  if (error || !count) return fail("Could not change the account status.");
  revalidatePath("/admin/users");
  return { ok: true, message: active ? "Account reactivated." : "Account deactivated. The user can no longer log in." };
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

/** Admin deletes any report (timeline, cleanup, rating and corrections cascade) and its photos. */
export async function adminDeleteReport(reportId: string): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return fail("Only the barangay admin can delete reports.");
  if (!z.uuid().safeParse(reportId).success) return fail("Invalid report.");
  const { supabase } = session;

  const { data: report } = await supabase.from("reports").select("id, reporter_id").eq("id", reportId).maybeSingle();
  if (!report) return fail("Report not found.");

  const { error, count } = await supabase.from("reports").delete({ count: "exact" }).eq("id", reportId);
  if (error || !count) return fail("Could not delete the report.");
  await removeReportPhotos(supabase, report.reporter_id, report.id);

  revalidatePath("/dashboard");
  return { ok: true, message: "Report deleted." };
}

// ---------------------------------------------------------------------------
// Weekly summaries
// ---------------------------------------------------------------------------

export async function generateWeeklySummary(): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return fail("Only the barangay admin can generate summaries.");
  const { supabase, user } = session;

  const since = new Date(Date.now() - 120 * 24 * 3600 * 1000).toISOString();
  const [reportsRes, correctionsRes] = await Promise.all([
    supabase
      .from("reports")
      .select(
        "id, tracking_code, status, purok, landmark, created_at, verified_at, category, ai_category, ai_status, reported_category, urgency, auto_urgency, cleanups(cleared_at), ratings(score)",
      )
      .or(`created_at.gte.${since},status.in.(submitted,verified,scheduled)`)
      .limit(5000)
      .returns<SummaryReport[]>(),
    supabase
      .from("triage_corrections")
      .select("report_id, field")
      .gte("created_at", new Date(Date.now() - 8 * 24 * 3600 * 1000).toISOString())
      .returns<SummaryCorrection[]>(),
  ]);
  if (reportsRes.error || correctionsRes.error) return fail("Could not read the reports for the summary.");

  const stats = computeWeeklyStats(reportsRes.data ?? [], correctionsRes.data ?? []);
  const content = renderWeeklySummary(stats);

  const { data, error } = await supabase
    .from("weekly_summaries")
    .insert({ week_start: stats.week_start, week_end: stats.week_end, content, stats, generated_by: user.id })
    .select("id")
    .single();
  if (error || !data) return fail("Could not save the summary.");

  revalidatePath("/admin/summaries");
  return { ok: true, message: "Weekly summary generated.", data: { id: data.id } };
}

export async function deleteWeeklySummary(id: string): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return fail("Only the barangay admin can delete summaries.");
  const { error, count } = await session.supabase.from("weekly_summaries").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return fail("Could not delete the summary.");
  revalidatePath("/admin/summaries");
  return { ok: true, message: "Summary deleted." };
}
