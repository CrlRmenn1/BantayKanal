import { Card } from "@/components/ui/Card";
import { SignUpForm } from "@/components/auth/SignUpForm";

export const metadata = { title: "Sign up" };

export default function SignUpPage() {
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-1 text-2xl font-bold text-brand-900">Create a resident account</h1>
      <p className="mb-5 text-sm text-gray-600">
        Report clogged drains and dumping, and follow every report until it is cleared.
      </p>
      <Card>
        <SignUpForm />
      </Card>
      <p className="mt-4 text-center text-xs text-gray-500">
        Barangay officials: your account is created by the barangay admin.
      </p>
    </div>
  );
}
