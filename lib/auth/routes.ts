import type { Role } from "@/lib/types";

/** Where each role lands after logging in. */
export function homeFor(role: Role | null | undefined): string {
  if (role === "official" || role === "admin") return "/dashboard";
  if (role === "resident") return "/my-reports";
  return "/";
}

type Rule = { roles: Role[] } | "guest-only";

/** Which roles may open a path. Paths not listed are public. */
export function ruleFor(pathname: string): Rule | null {
  if (pathname === "/login" || pathname === "/signup") return "guest-only";
  if (pathname.startsWith("/admin")) return { roles: ["admin"] };
  if (pathname.startsWith("/dashboard")) return { roles: ["official", "admin"] };
  if (pathname.startsWith("/report/new") || pathname.startsWith("/my-reports")) return { roles: ["resident"] };
  return null;
}

/** Only allow redirects to paths inside this site. */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return null;
  return next;
}
