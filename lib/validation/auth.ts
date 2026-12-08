import { z } from "zod";

export const signUpSchema = z
  .object({
    full_name: z.string().trim().min(2, "Enter your full name").max(100),
    purok: z.string().trim().min(1, "Choose your purok"),
    contact_number: z
      .string()
      .trim()
      .regex(/^(09\d{9}|\+639\d{9})$/, "Use a PH mobile number like 09171234567"),
    email: z.email("Enter a valid email address").trim().toLowerCase(),
    password: z.string().min(8, "Use at least 8 characters"),
    confirm_password: z.string(),
  })
  .refine((d) => d.password === d.confirm_password, {
    path: ["confirm_password"],
    message: "Passwords do not match",
  });

export const loginSchema = z.object({
  email: z.email("Enter a valid email address").trim().toLowerCase(),
  password: z.string().min(1, "Enter your password"),
});
