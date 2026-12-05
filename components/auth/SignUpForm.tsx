"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUp } from "@/lib/auth/actions";
import { initialState } from "@/lib/action-state";
import { PUROKS } from "@/lib/constants";
import { Alert } from "@/components/ui/Alert";
import { SubmitButton } from "@/components/ui/Button";
import { SelectField, TextField } from "@/components/ui/Field";

export function SignUpForm() {
  const [state, action] = useActionState(signUp, initialState);
  const e = state.fieldErrors ?? {};

  if (state.ok) {
    return (
      <div className="space-y-4">
        <Alert tone="success">{state.message}</Alert>
        <Link href="/login" className="block text-center text-sm font-semibold text-brand-700 hover:underline">
          Go to log in
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4" noValidate>
      {state.message && <Alert tone="error">{state.message}</Alert>}
      <TextField label="Full name" name="full_name" autoComplete="name" required errors={e.full_name} />
      <SelectField
        label="Purok"
        name="purok"
        required
        placeholder="Choose your purok"
        options={PUROKS.map((p) => ({ value: p, label: p }))}
        errors={e.purok}
      />
      <TextField
        label="Mobile number"
        name="contact_number"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="09171234567"
        required
        errors={e.contact_number}
      />
      <TextField label="Email" name="email" type="email" autoComplete="email" required errors={e.email} />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters"
        required
        errors={e.password}
      />
      <TextField
        label="Confirm password"
        name="confirm_password"
        type="password"
        autoComplete="new-password"
        required
        errors={e.confirm_password}
      />
      <SubmitButton className="w-full" pendingText="Creating account…">
        Create account
      </SubmitButton>
      <p className="text-center text-sm text-gray-600">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-brand-700 hover:underline">
          Log in
        </Link>
      </p>
    </form>
  );
}
