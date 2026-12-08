import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { homeFor, ruleFor } from "@/lib/auth/routes";
import type { Role } from "@/lib/types";

/**
 * Runs before every page request:
 * 1. refreshes the Supabase session cookie,
 * 2. sends visitors away from pages their role cannot open,
 * 3. signs out deactivated accounts.
 * Pages and Server Actions check roles again (this is only the first gate).
 */
export async function proxy(request: NextRequest) {
  const { res, user, supabase } = await updateSession(request);
  const { pathname } = request.nextUrl;
  const rule = ruleFor(pathname);

  const redirectTo = (path: string) => {
    const redirect = NextResponse.redirect(new URL(path, request.url));
    res.current.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  };

  if (!user) {
    if (rule && rule !== "guest-only") {
      return redirectTo(`/login?next=${encodeURIComponent(pathname)}`);
    }
    return res.current;
  }

  if (!rule) return res.current;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle<{ role: Role; is_active: boolean }>();

  if (error) {
    // Could not read the profile (e.g. missing table permissions). This is NOT a
    // deactivated account, so do not sign the user out; log it and let the page decide.
    console.error("[proxy] could not read profile:", error.message);
    return res.current;
  }
  if (!profile) {
    // Logged in, but no profiles row (account created before the migration ran).
    await supabase.auth.signOut();
    return redirectTo("/login?error=noprofile");
  }
  if (!profile.is_active) {
    await supabase.auth.signOut();
    return redirectTo("/login?error=deactivated");
  }

  if (rule === "guest-only") return redirectTo(homeFor(profile.role));
  if (!rule.roles.includes(profile.role)) return redirectTo(homeFor(profile.role));
  return res.current;
}

export const config = {
  matcher: [
    // Run on everything except static files and images.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
