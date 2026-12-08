"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { deleteWeeklySummary, generateWeeklySummary } from "@/lib/admin/actions";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmDialog";

export function GenerateSummaryButton() {
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      loading={pending}
      onClick={() =>
        start(async () => {
          const res = await generateWeeklySummary();
          if (res.ok) toast.success(res.message);
          else toast.error(res.message);
        })
      }
    >
      {pending ? "Generating…" : "Generate weekly summary"}
    </Button>
  );
}

export function DeleteSummaryButton({ id }: { id: string }) {
  return (
    <ConfirmButton
      label="Delete"
      className="!px-3 !py-1.5"
      title="Delete this summary?"
      body="You can generate a new one at any time."
      onConfirm={async () => {
        const res = await deleteWeeklySummary(id);
        if (res.ok) toast.success(res.message);
        else toast.error(res.message);
      }}
    />
  );
}
