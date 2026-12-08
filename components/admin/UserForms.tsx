"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { createOfficial, setUserActive, updateUserProfile } from "@/lib/admin/actions";
import { PUROKS } from "@/lib/constants";
import { Button, SubmitButton } from "@/components/ui/Button";
import { SelectField, TextField } from "@/components/ui/Field";
import { ConfirmButton } from "@/components/ui/ConfirmDialog";
import { useToastAction } from "@/components/dashboard/useToastAction";
import type { Profile } from "@/lib/types";

const purokOptions = PUROKS.map((p) => ({ value: p, label: p }));

export function CreateOfficialForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action] = useToastAction(createOfficial, () => formRef.current?.reset());
  const e = state.fieldErrors ?? {};
  return (
    <form ref={formRef} action={action} className="grid gap-3 sm:grid-cols-2">
      <TextField label="Full name" name="full_name" errors={e.full_name} />
      <TextField label="Email (used to log in)" name="email" type="email" errors={e.email} />
      <TextField label="Temporary password" name="password" type="text" autoComplete="off" hint="At least 8 characters. Share it privately." errors={e.password} />
      <SelectField
        label="Role"
        name="role"
        defaultValue="official"
        options={[
          { value: "official", label: "Official (verify and manage reports)" },
          { value: "admin", label: "Admin (also manages accounts)" },
        ]}
      />
      <SelectField label="Assigned purok (optional)" name="purok" placeholder="—" options={purokOptions} />
      <TextField label="Mobile number (optional)" name="contact_number" type="tel" placeholder="09171234567" errors={e.contact_number} />
      <div className="sm:col-span-2">
        <SubmitButton pendingText="Creating account…">Create account</SubmitButton>
      </div>
    </form>
  );
}

export function UserRow({ user, isSelf }: { user: Profile; isSelf: boolean }) {
  const [editing, setEditing] = useState(false);
  const [state, action] = useToastAction(updateUserProfile, () => setEditing(false));
  const [toggling, startToggle] = useTransition();
  const e = state.fieldErrors ?? {};

  function toggle(active: boolean) {
    startToggle(async () => {
      const res = await setUserActive(user.id, active);
      if (res.ok) toast.success(res.message);
      else toast.error(res.message);
    });
  }

  if (editing) {
    return (
      <li className="rounded-xl border border-brand-500 bg-white p-4">
        <form action={action} className="grid gap-3 sm:grid-cols-3">
          <input type="hidden" name="id" value={user.id} />
          <TextField label="Full name" name="full_name" defaultValue={user.full_name} errors={e.full_name} />
          <SelectField label="Purok" name="purok" defaultValue={user.purok ?? ""} placeholder="—" options={purokOptions} />
          <TextField label="Mobile number" name="contact_number" defaultValue={user.contact_number ?? ""} errors={e.contact_number} />
          <div className="flex gap-2 sm:col-span-3">
            <SubmitButton pendingText="Saving…">Save</SubmitButton>
            <Button type="button" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className={`flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between ${user.is_active ? "" : "opacity-60"}`}>
      <div className="min-w-0">
        <p className="font-semibold text-gray-900">
          {user.full_name || "(no name)"} {isSelf && <span className="text-xs font-normal text-gray-500">(you)</span>}
        </p>
        <p className="text-xs text-gray-500">
          <span className="capitalize">{user.role}</span> · {user.purok || "No purok"} · {user.contact_number || "No mobile"}
        </p>
        {!user.is_active && <p className="text-xs font-semibold text-red-600">Deactivated</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" className="!px-3 !py-1.5" onClick={() => setEditing(true)}>
          Edit
        </Button>
        {user.is_active ? (
          !isSelf && (
            <ConfirmButton
              label="Deactivate"
              className="!px-3 !py-1.5"
              title={`Deactivate ${user.full_name}?`}
              body="They will be logged out and cannot log in until you reactivate the account. Their reports stay in the system."
              confirmLabel="Deactivate"
              onConfirm={async () => toggle(false)}
            />
          )
        ) : (
          <Button type="button" className="!px-3 !py-1.5" loading={toggling} onClick={() => toggle(true)}>
            Reactivate
          </Button>
        )}
      </div>
    </li>
  );
}
