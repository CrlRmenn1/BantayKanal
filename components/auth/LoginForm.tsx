"use client";

import Link from "next/link";
import { useActionState } from "react";
import { logIn } from "@/lib/auth/actions";
import { initialState } from "@/lib/action-state";
import { Alert } from "@/components/ui/Alert";
import { SubmitButton } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState(logIn, initialState);
  const e = state.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-4" noValidate>
      {state.message && <Alert tone="error">{state.message}</Alert>}
      {next && <input type="hidden" name="next" value={next} />}
      <TextField label="Email" name="email" type="email" autoComplete="email" required errors={e.email} />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        errors={e.password}
      />
      <SubmitButton className="w-full" pendingText="Logging in…">
        Log in
      </SubmitButton>
      <p className="text-center text-sm text-gray-600">
        New here?{" "}
        <Link href="/signup" className="font-semibold text-brand-700 hover:underline">
          Create a resident account
        </Link>
      </p>
    </form>
  );
}
