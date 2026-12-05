"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActiveProfile } from "@/lib/auth/session";
import { fail, type ActionState } from "@/lib/action-state";
import { MAX_REPORTS_PER_DAY, PHOTO_BUCKET } from "@/lib/constants";
import { MAX_PHOTO_BYTES, ratingSchema, reportSchema } from "@/lib/validation/report";
import { removeReportPhotos } from "@/lib/storage";
import { triage } from "@/lib/triage";

/** Resident submits a new report: validate → rate limit → upload photo → save → first timeline entry. */
export async function createReport(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await getActiveProfile(["resident"]);
  if (!session) return fail("Please log in with a resident account to send a report.");
  const { supabase, user } = session;

  const photo = formData.get("photo");
  if (!(photo instanceof File) || photo.size === 0) {
    return fail("Please add a photo.", { photo: ["A photo is required"] });
  }
  if (!photo.type.startsWith("image/")) return fail("The photo must be an image.", { photo: ["Not an image"] });
  if (photo.size > MAX_PHOTO_BYTES) return fail("The photo is too large (max 2 MB).", { photo: ["Too large"] });

  const fields = Object.fromEntries([...formData.entries()].filter(([k]) => k !== "photo"));
  const parsed = reportSchema.safeParse(fields);
  if (!parsed.success) {
    return fail("Please fix the highlighted fields.", z.flattenError(parsed.error).fieldErrors);
  }

  // Friendly check first; the database trigger enforces the same limit.
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count } = await supabase
    .from("reports")
    .select("id", { count: "exact", head: true })
    .eq("reporter_id", user.id)
    .gte("created_at", since);
  if ((count ?? 0) >= MAX_REPORTS_PER_DAY) {
    return fail(`You can send at most ${MAX_REPORTS_PER_DAY} reports in 24 hours. Please try again later.`);
  }

  const id = crypto.randomUUID();
  const photoPath = `${user.id}/${id}/before.jpg`;
  const upload = await supabase.storage
    .from(PHOTO_BUCKET)
    .upload(photoPath, photo, { contentType: photo.type, upsert: false });
  if (upload.error) return fail("We could not upload the photo. Check your connection and try again.");

  // Rules-based urgency and flood risk from the checklist answers (see lib/triage).
  const t = triage(parsed.data);

  const { data: report, error } = await supabase
    .from("reports")
    .insert({
      id,
      reporter_id: user.id,
      photo_path: photoPath,
      ...parsed.data,
      landmark: parsed.data.landmark || null,
      auto_urgency: t.urgency,
      flood_risk: t.floodRisk,
      triage_reason: t.reason,
    })
    .select("id, tracking_code")
    .single();

  if (error || !report) {
    await supabase.storage.from(PHOTO_BUCKET).remove([photoPath]);
    if (error?.message.includes("RATE_LIMIT")) {
      return fail(`You can send at most ${MAX_REPORTS_PER_DAY} reports in 24 hours.`);
    }
    return fail("We could not save your report. Please try again.");
  }

  await supabase.from("report_status_history").insert({
    report_id: report.id,
    status: "submitted",
    changed_by: user.id,
    note: "Report submitted by resident",
  });

  revalidatePath("/my-reports");
  return { ok: true, message: "Report sent!", data: { tracking_code: report.tracking_code } };
}

/** Resident deletes their own report while it is still 'submitted' (RLS enforces the same rule). */
export async function deleteOwnReport(reportId: string): Promise<ActionState> {
  const session = await getActiveProfile(["resident"]);
  if (!session) return fail("Please log in again.");
  const { supabase, user } = session;

  const { data: report } = await supabase
    .from("reports")
    .select("id, status, reporter_id")
    .eq("id", reportId)
    .single();
  if (!report || report.reporter_id !== user.id) return fail("Report not found.");
  if (report.status !== "submitted") return fail("Only reports that are not yet verified can be deleted.");

  const { error, count } = await supabase.from("reports").delete({ count: "exact" }).eq("id", reportId);
  if (error || !count) return fail("Could not delete the report. Please try again.");
  await removeReportPhotos(supabase, user.id, reportId);

  revalidatePath("/my-reports");
  return { ok: true, message: "Report deleted." };
}

/** Resident rates (or re-rates) a cleared report. */
export async function saveRating(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await getActiveProfile(["resident"]);
  if (!session) return fail("Please log in again.");
  const parsed = ratingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Please choose a rating.", z.flattenError(parsed.error).fieldErrors);

  const { error } = await session.supabase.from("ratings").upsert(
    {
      report_id: parsed.data.report_id,
      resident_id: session.user.id,
      score: parsed.data.score,
      comment: parsed.data.comment || null,
    },
    { onConflict: "report_id" },
  );
  if (error) return fail("Could not save your rating. You can only rate your own cleared reports.");
  revalidatePath("/my-reports");
  return { ok: true, message: "Thank you for your feedback!" };
}

export async function deleteRating(reportId: string): Promise<ActionState> {
  const session = await getActiveProfile(["resident"]);
  if (!session) return fail("Please log in again.");
  const { error } = await session.supabase
    .from("ratings")
    .delete()
    .eq("report_id", reportId)
    .eq("resident_id", session.user.id);
  if (error) return fail("Could not remove the rating.");
  revalidatePath("/my-reports");
  return { ok: true, message: "Rating removed." };
}
