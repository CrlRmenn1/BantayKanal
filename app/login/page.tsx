import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { LoginForm } from "@/components/auth/LoginForm";
import { safeNext } from "@/lib/auth/routes";

export const metadata = { title: "Log in" };

const notices: Record<string, { tone: "error" | "success" | "info"; text: string }> = {
  deactivated: { tone: "error", text: "This account has been deactivated. Please contact the barangay admin." },
  noprofile: {
    tone: "error",
    text: "Your account has no profile in the database yet. Ask the admin to run the latest database migration, then log in again.",
  },
  link: { tone: "error", text: "That link is invalid or has expired. Please log in or sign up again." },
  loggedOut: { tone: "success", text: "You have been logged out." },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const notice = params.error ? notices[params.error] : params.loggedOut ? notices.loggedOut : undefined;

  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-1 text-2xl font-bold text-brand-900">Log in</h1>
      <p className="mb-5 text-sm text-gray-600">For residents, barangay officials, and admins.</p>
      {notice && (
        <div className="mb-4">
          <Alert tone={notice.tone}>{notice.text}</Alert>
        </div>
      )}
      <Card>
        <LoginForm next={safeNext(params.next) ?? undefined} />
      </Card>
    </div>
  );
}
