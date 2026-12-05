export type Role = "resident" | "official" | "admin";

export type NavLink = { href: string; label: string };

/** Navbar links for each kind of visitor. */
export function navLinksFor(role: Role | null): NavLink[] {
  const track = { href: "/track", label: "Track a report" };
  if (!role) return [track];
  if (role === "resident") {
    return [
      { href: "/report/new", label: "New report" },
      { href: "/my-reports", label: "My reports" },
      track,
    ];
  }
  const official = [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/dashboard/map", label: "Hotspot map" },
  ];
  if (role === "official") return [...official, track];
  return [
    ...official,
    { href: "/admin/users", label: "Officials" },
    { href: "/admin/summaries", label: "Weekly summary" },
  ];
}
