import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { homeFor } from "@/lib/auth/routes";
import type { Profile, Role } from "@/lib/types";

/** The logged-in user and their profile, read once per request. */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null };

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single<Profile>();
  return { supabase, user, profile: profile ?? null };
});

/**
 * Use at the top of protected pages and in Server Actions.
 * Redirects to /login if not logged in, or to the user's home if the role is not allowed.
 */
export async function requireRole(roles: Role[]) {
  const session = await getSession();
  if (!session.user || !session.profile) redirect("/login");
  if (!session.profile.is_active) redirect("/login?error=deactivated");
  if (!roles.includes(session.profile.role)) redirect(homeFor(session.profile.role));
  return { supabase: session.supabase, user: session.user, profile: session.profile };
}

/** For Server Actions: returns the session or null instead of redirecting. */
export async function getActiveProfile(roles: Role[]) {
  const session = await getSession();
  if (!session.user || !session.profile || !session.profile.is_active) return null;
  if (!roles.includes(session.profile.role)) return null;
  return { supabase: session.supabase, user: session.user, profile: session.profile };
}
