import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Creates a Supabase client bound to this request, refreshes the session
 * cookie, and returns the current user (or null).
 * `res.current` always holds the latest response, because Supabase may
 * replace it when it writes new cookies (for example after signOut()).
 */
export async function updateSession(request: NextRequest) {
  const res = { current: NextResponse.next({ request }) };

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          res.current = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => res.current.cookies.set(name, value, options));
          Object.entries(headers).forEach(([key, value]) => res.current.headers.set(key, value));
        },
      },
    },
  );

  // Do not run code between createServerClient and getUser().
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return { res, user, supabase };
}
