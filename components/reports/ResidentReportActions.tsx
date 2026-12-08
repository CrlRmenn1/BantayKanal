"use client";

import { useActionState, useState } from "react";
import { toast } from "sonner";
import { deleteOwnReport, deleteRating, saveRating } from "@/lib/reports/resident-actions";
import { initialState } from "@/lib/action-state";
import { ConfirmButton } from "@/components/ui/ConfirmDialog";
import { SubmitButton, Button } from "@/components/ui/Button";
import { TextArea } from "@/components/ui/Field";

export function DeleteReportButton({ reportId, code }: { reportId: string; code: string }) {
  return (
    <ConfirmButton
      label="Delete"
      variant="danger"
      className="!px-3 !py-1.5"
      title={`Delete report ${code}?`}
      body="The photo and all details will be removed. You can only do this before the barangay verifies it."
      onConfirm={async () => {
        const res = await deleteOwnReport(reportId);
        if (res.ok) toast.success(res.message);
        else toast.error(res.message);
      }}
    />
  );
}

function Stars({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          onClick={() => onChange(n)}
          className={`text-3xl leading-none ${n <= value ? "text-amber-400" : "text-gray-300"}`}
        >
          ★
        </button>
      ))}
    </div>
  );
}

export function RatingForm({
  reportId,
  existing,
}: {
  reportId: string;
  existing: { score: number; comment: string | null } | null;
}) {
  const [editing, setEditing] = useState(!existing);
  const [score, setScore] = useState(existing?.score ?? 0);
  const [state, action] = useActionState(async (prev: typeof initialState, fd: FormData) => {
    const res = await saveRating(prev, fd);
    if (res.ok) {
      toast.success(res.message);
      setEditing(false);
    }
    return res;
  }, initialState);

  if (existing && !editing) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 p-3">
        <div>
          <p className="text-sm font-semibold text-gray-800">
            Your rating: <span className="text-amber-500">{"★".repeat(existing.score)}</span>
            <span className="text-gray-300">{"★".repeat(5 - existing.score)}</span>
          </p>
          {existing.comment && <p className="text-xs text-gray-600">“{existing.comment}”</p>}
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="secondary" className="!px-3 !py-1.5" onClick={() => setEditing(true)}>
            Edit
          </Button>
          <ConfirmButton
            label="Remove"
            className="!px-3 !py-1.5"
            title="Remove your rating?"
            body="You can rate this report again later."
            confirmLabel="Remove"
            onConfirm={async () => {
              const res = await deleteRating(reportId);
              if (res.ok) {
                toast.success(res.message);
                setScore(0);
                setEditing(true);
              } else toast.error(res.message);
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-2 rounded-lg bg-amber-50 p-3">
      <p className="text-sm font-semibold text-gray-800">How did the barangay do?</p>
      <input type="hidden" name="report_id" value={reportId} />
      <input type="hidden" name="score" value={score || ""} />
      <Stars value={score} onChange={setScore} />
      {state.fieldErrors?.score && <p className="text-xs text-red-600">{state.fieldErrors.score[0]}</p>}
      <TextArea label="Comment (optional)" name="comment" rows={2} maxLength={300} defaultValue={existing?.comment ?? ""} />
      {state.message && !state.ok && <p className="text-xs text-red-600">{state.message}</p>}
      <div className="flex gap-2">
        <SubmitButton pendingText="Saving…">Submit rating</SubmitButton>
        {existing && (
          <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
