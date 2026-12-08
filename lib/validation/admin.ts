import { z } from "zod";

const phone = z
  .string()
  .trim()
  .regex(/^(09\d{9}|\+639\d{9})$/, "Use a PH mobile number like 09171234567")
  .or(z.literal(""));

export const createOfficialSchema = z.object({
  full_name: z.string().trim().min(2, "Enter the full name").max(100),
  email: z.email("Enter a valid email").trim().toLowerCase(),
  password: z.string().min(8, "Temporary password must have at least 8 characters"),
  role: z.enum(["official", "admin"]).default("official"),
  purok: z.string().trim().max(50).optional().default(""),
  contact_number: phone.optional().default(""),
});

export const updateProfileSchema = z.object({
  id: z.uuid(),
  full_name: z.string().trim().min(2, "Enter the full name").max(100),
  purok: z.string().trim().max(50).optional().default(""),
  contact_number: phone.optional().default(""),
});
