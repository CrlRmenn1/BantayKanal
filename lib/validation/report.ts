import { z } from "zod";
import { CATEGORIES } from "@/lib/constants";

const yesNo = z.enum(["yes", "no"]).transform((v) => v === "yes");
const optionalNumber = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? Number(v) : null))
  .pipe(z.number().finite().nullable());

export const reportSchema = z
  .object({
    reported_category: z.enum(CATEGORIES, { error: "Choose what you saw" }),
    blockage: z.enum(["none", "partial", "full"], { error: "Answer this question" }),
    water_pooling: yesNo,
    pile_size: z.enum(["small", "medium", "large"], { error: "Answer this question" }),
    near_waterway: yesNo,
    privacy_flag: z
      .string()
      .optional()
      .transform((v) => v === "on"),
    purok: z.string().trim().min(1, "Choose the purok"),
    landmark: z.string().trim().max(200).optional().default(""),
    latitude: optionalNumber,
    longitude: optionalNumber,
    note: z.string().trim().max(500, "Keep the note under 500 characters").optional().default(""),
    report_language: z.enum(["en", "fil"]).default("en"),
  })
  .refine((d) => (d.latitude != null && d.longitude != null) || d.landmark.length > 0, {
    path: ["landmark"],
    message: "Pin your location with GPS or type a landmark",
  })
  .refine((d) => d.latitude == null || (d.latitude >= -90 && d.latitude <= 90), { path: ["latitude"], message: "Invalid GPS" });

export type ReportInput = z.infer<typeof reportSchema>;

export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

export const ratingSchema = z.object({
  report_id: z.uuid(),
  score: z.coerce.number().int().min(1, "Choose 1 to 5 stars").max(5),
  comment: z.string().trim().max(300).optional().default(""),
});
