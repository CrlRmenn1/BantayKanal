import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { Navbar } from "@/components/Navbar";
import { getSession } from "@/lib/auth/session";
import { logOut } from "@/lib/auth/actions";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Bantay Kanal", template: "%s · Bantay Kanal" },
  description: "Report and track clogged drains and illegal dumping in your barangay.",
};

export const viewport: Viewport = { themeColor: "#063d30" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await getSession();
  const active = profile?.is_active ? profile : null;

  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <Navbar role={active?.role ?? null} name={active?.full_name || null} logoutAction={logOut} />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">{children}</main>
        <footer className="no-print border-t border-gray-200 px-4 py-4 text-center text-xs text-gray-500">
          Bantay Kanal · IT 415 Final Project · Davao del Norte State College
        </footer>
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}
