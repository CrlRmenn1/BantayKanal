"use client";

import { useState, startTransition } from "react";
import imageCompression from "browser-image-compression";
import { toast } from "sonner";
import { markCleared, rejectReport, scheduleCleanup, verifyReport } from "@/lib/reports/official-actions";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/constants";
import type { Category } from "@/lib/types";
import { Button, SubmitButton } from "@/components/ui/Button";
import { SelectField, TextArea, TextField } from "@/components/ui/Field";
import { useToastAction } from "./useToastAction";

const URGENCY_OPTIONS = [5, 4, 3, 2, 1].map((n) => ({
  value: String(n),
  label: `${n} — ${["", "Can wait", "Low", "Medium", "High", "Act today"][n]}`,
}));

export function VerifyForm({
  reportId,
  suggestedCategory,
  suggestedUrgency,
  categorySource,
}: {
  reportId: string;
  suggestedCategory: Category;
  suggestedUrgency: number | null;
  categorySource: "ai" | "resident";
}) {
  const [state, action] = useToastAction(verifyReport);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="report_id" value={reportId} />
      <SelectField
        label="Category"
        name="category"
        defaultValue={suggestedCategory}
        options={CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))}
        hint={categorySource === "ai" ? "Prefilled from the AI photo check" : "Prefilled from the resident's answer"}
        errors={e.category}
      />
      <SelectField
        label="Urgency"
        name="urgency"
        defaultValue={suggestedUrgency ? String(suggestedUrgency) : ""}
        placeholder="Choose urgency"
        options={URGENCY_OPTIONS}
        hint="Prefilled from the triage rules"
        errors={e.urgency}
      />
      <SubmitButton pendingText="Verifying…" className="w-full">✓ Verify report</SubmitButton>
    </form>
  );
}

export function RejectForm({ reportId }: { reportId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useToastAction(rejectReport, () => setOpen(false));
  if (!open) {
    return (
      <Button type="button" variant="secondary" className="w-full" onClick={() => setOpen(true)}>
        Reject report…
      </Button>
    );
  }
  return (
    <form action={action} className="space-y-3 rounded-lg border border-red-200 bg-red-50 p-3">
      <input type="hidden" name="report_id" value={reportId} />
      <TextArea
        label="Reason (the resident will see this)"
        name="reason"
        rows={2}
        placeholder="e.g. The photo does not show waste or a drain."
        errors={state.fieldErrors?.reason}
      />
      <div className="flex gap-2">
        <SubmitButton variant="danger" pendingText="Rejecting…">Reject</SubmitButton>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </form>
  );
}

export function ScheduleForm({
  reportId,
  current,
  today,
}: {
  reportId: string;
  current?: { scheduled_date: string; crew: string } | null;
  /** Today's date in the Philippines (YYYY-MM-DD), passed from the server. */
  today: string;
}) {
  const [state, action] = useToastAction(scheduleCleanup);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="report_id" value={reportId} />
      <TextField label="Cleanup date" name="scheduled_date" type="date" min={today} defaultValue={current?.scheduled_date ?? ""} errors={e.scheduled_date} />
      <TextField
        label="Crew / person in charge"
        name="crew"
        placeholder="e.g. Environment Committee crew A"
        defaultValue={current?.crew ?? ""}
        errors={e.crew}
      />
      <SubmitButton pendingText="Saving…" className="w-full">{current ? "Reschedule" : "Schedule cleanup"}</SubmitButton>
    </form>
  );
}

export function ClearForm({ reportId }: { reportId: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [state, action, pending] = useToastAction(markCleared);

  async function onFile(ev: React.ChangeEvent<HTMLInputElement>) {
    const f = ev.target.files?.[0];
    if (!f) return;
    setBusy(true);
    try {
      const small = await imageCompression(f, { maxSizeMB: 0.9, maxWidthOrHeight: 1600, useWebWorker: true, fileType: "image/jpeg" });
      setFile(new File([small], "after.jpg", { type: "image/jpeg" }));
      setPreview(URL.createObjectURL(small));
    } catch {
      toast.error("Could not read that photo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (!file) {
          toast.error("Add the after photo first.");
          return;
        }
        const fd = new FormData();
        fd.set("report_id", reportId);
        fd.set("after_photo", file);
        startTransition(() => action(fd));
      }}
    >
      <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-gray-300 bg-white p-3 text-center text-sm hover:border-brand-500">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="After photo" className="max-h-48 rounded-lg" />
        ) : (
          <span className="font-semibold text-brand-700">📷 Add the after photo</span>
        )}
        <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={onFile} />
      </label>
      {busy && <p className="text-xs text-gray-500">Preparing photo…</p>}
      {state.fieldErrors?.after_photo && <p className="text-xs text-red-600">{state.fieldErrors.after_photo[0]}</p>}
      <Button type="submit" className="w-full" loading={pending} disabled={busy || !file}>
        {pending ? "Uploading…" : "Mark as cleared"}
      </Button>
    </form>
  );
}
