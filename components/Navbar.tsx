"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { navLinksFor } from "@/lib/nav";
import type { Role } from "@/lib/types";

type Props = {
  role: Role | null;
  name: string | null;
  logoutAction?: () => Promise<void>;
};

export function Navbar({ role, name, logoutAction }: Props) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const links = navLinksFor(role);

  const linkClass = (href: string) =>
    `block rounded-md px-3 py-2 text-sm font-medium ${
      pathname === href ? "bg-brand-700 text-white" : "text-brand-50 hover:bg-brand-600"
    }`;

  const account = role ? (
    <div className="flex flex-col gap-2 md:flex-row md:items-center">
      <span className="px-3 text-sm text-brand-100">
        {name ?? "Account"} · <span className="capitalize">{role}</span>
      </span>
      {logoutAction && (
        <form action={logoutAction}>
          <button className="w-full rounded-md border border-brand-100/40 px-3 py-2 text-left text-sm text-white hover:bg-brand-600 md:w-auto">
            Log out
          </button>
        </form>
      )}
    </div>
  ) : (
    <div className="flex flex-col gap-2 md:flex-row">
      <Link href="/login" className={linkClass("/login")} onClick={() => setOpen(false)}>
        Log in
      </Link>
      <Link
        href="/signup"
        className="block rounded-md bg-white px-3 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50"
        onClick={() => setOpen(false)}
      >
        Sign up
      </Link>
    </div>
  );

  return (
    <header className="no-print sticky top-0 z-[1000] bg-brand-900 text-white shadow">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
          <span aria-hidden className="grid h-8 w-8 place-items-center rounded-full bg-brand-500 text-sm">
            BK
          </span>
          Bantay Kanal
        </Link>
        <button
          type="button"
          className="rounded-md p-2 hover:bg-brand-600 md:hidden"
          aria-label="Toggle menu"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
        <div className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={linkClass(l.href)}>
              {l.label}
            </Link>
          ))}
          <div className="ml-3">{account}</div>
        </div>
      </nav>
      {open && (
        <div className="space-y-1 border-t border-brand-700 px-4 pb-4 pt-2 md:hidden">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={linkClass(l.href)} onClick={() => setOpen(false)}>
              {l.label}
            </Link>
          ))}
          <div className="pt-2">{account}</div>
        </div>
      )}
    </header>
  );
}
