"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { homeFor, safeNext } from "@/lib/auth/routes";
import { fail, type ActionState } from "@/lib/action-state";
import { loginSchema, signUpSchema } from "@/lib/validation/auth";
import type { Role } from "@/lib/types";

/** Turns Supabase auth errors into messages a resident can act on. */
function friendlyAuthError(code: string | undefined, fallback: string): string {
  switch (code) {
    case "invalid_credentials":
      return "Wrong email or password.";
    case "email_not_confirmed":
      return "Please confirm your email first. Check your inbox for the link.";
    case "user_already_exists":
    case "email_exists":
      return "An account with this email already exists. Try logging in.";
    case "weak_password":
      return "That password is too weak. Use at least 8 characters with letters and numbers.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many attempts. Please wait a few minutes and try again.";
    case "email_address_invalid":
      return "That email address is not accepted. Try another one.";
    default:
      return fallback || "Something went wrong. Please try again.";
  }
}

export async function signUp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return fail("Please fix the highlighted fields.", z.flattenError(parsed.error).fieldErrors);
  }
  const { email, password, full_name, purok, contact_number } = parsed.data;
  const supabase = await createClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // The database trigger copies these into the profiles table (role is always 'resident').
      data: { full_name, purok, contact_number },
      emailRedirectTo: `${siteUrl}/auth/callback?next=/my-reports`,
    },
  });

  if (error) return fail(friendlyAuthError(error.code, error.message));
  // When email confirmation is on, Supabase hides existing accounts by returning no identities.
  if (data.user && data.user.identities?.length === 0) {
    return fail(friendlyAuthError("user_already_exists", ""));
  }
  if (!data.session) {
    return {
      ok: true,
      message: "Account created! Check your email and click the confirmation link, then log in.",
    };
  }
  redirect("/my-reports");
}

export async function logIn(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return fail("Please fix the highlighted fields.", z.flattenError(parsed.error).fieldErrors);
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return fail(friendlyAuthError(error.code, error.message));

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", data.user.id)
    .maybeSingle<{ role: Role; is_active: boolean }>();

  if (profileError) {
    console.error("[logIn] could not read profile:", profileError.message);
    await supabase.auth.signOut();
    return fail(`Logged in, but your profile could not be read (${profileError.message}). Ask the admin to run the latest database migration.`);
  }
  if (!profile) {
    await supabase.auth.signOut();
    return fail("Your account has no profile yet. Ask the admin to run the latest database migration, then try again.");
  }
  if (!profile.is_active) {
    await supabase.auth.signOut();
    return fail("This account has been deactivated. Please contact the barangay admin.");
  }

  const next = safeNext(formData.get("next")?.toString());
  redirect(next ?? homeFor(profile.role));
}

export async function logOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login?loggedOut=1");
}
