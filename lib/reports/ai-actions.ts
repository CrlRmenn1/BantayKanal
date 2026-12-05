"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActiveProfile } from "@/lib/auth/session";
import { fail, type ActionState } from "@/lib/action-state";
import { CATEGORIES } from "@/lib/constants";
import { AI_MODEL } from "@/lib/ai/labels";

const aiResultSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    ai_category: z.enum(CATEGORIES).nullable(),
    ai_is_waste: z.boolean(),
    ai_confidence: z.number().min(0).max(1),
    ai_scores: z.record(z.string(), z.number().min(0).max(1)),
  }),
  z.object({ ok: z.literal(false) }),
]);

/**
 * Saves the AI classification computed in the official's browser.
 * Only officials/admins may call this; the AI never changes the report status.
 */
export async function saveAiResult(reportId: string, input: unknown): Promise<ActionState> {
  const session = await getActiveProfile(["official", "admin"]);
  if (!session) return fail("Only barangay officials can save AI results.");
  const parsed = aiResultSchema.safeParse(input);
  if (!parsed.success || !z.uuid().safeParse(reportId).success) return fail("Invalid AI result.");

  const now = new Date().toISOString();
  const update = parsed.data.ok
    ? {
        ai_category: parsed.data.ai_category,
        ai_is_waste: parsed.data.ai_is_waste,
        ai_confidence: parsed.data.ai_confidence,
        ai_scores: parsed.data.ai_scores,
        ai_model: AI_MODEL,
        ai_status: "done",
        ai_checked_at: now,
      }
    : { ai_status: "failed", ai_model: AI_MODEL, ai_checked_at: now };

  const { error } = await session.supabase.from("reports").update(update).eq("id", reportId);
  if (error) return fail("Could not save the AI result.");
  revalidatePath(`/dashboard/reports/${reportId}`);
  revalidatePath("/dashboard");
  return { ok: true, message: parsed.data.ok ? "AI result saved." : "AI could not classify this photo." };
}
