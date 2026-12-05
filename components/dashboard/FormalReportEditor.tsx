"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { regenerateDraftReport, saveDraftReport } from "@/lib/reports/official-actions";
import { Button, SubmitButton, buttonClass } from "@/components/ui/Button";
import { useToastAction } from "./useToastAction";

/** Edit, rebuild (English/Filipino) and print the formal report filled from the template. */
export function FormalReportEditor({ reportId, text, language }: { reportId: string; text: string; language: "en" | "fil" }) {
  const [state, action] = useToastAction(saveDraftReport);
  const [rebuilding, startRebuild] = useTransition();
  const [version, setVersion] = useState(0);

  function rebuild(lang: "en" | "fil") {
    startRebuild(async () => {
      const res = await regenerateDraftReport(reportId, lang);
      if (res.ok) {
        toast.success(res.message);
        setVersion((v) => v + 1); // remount the textarea with the new text
      } else toast.error(res.message);
    });
  }

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="report_id" value={reportId} />
      <textarea
        key={`${version}-${text.length}`}
        name="draft_report"
        defaultValue={text}
        rows={16}
        className="w-full rounded-lg border border-gray-300 p-3 font-mono text-xs leading-relaxed focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 sm:text-sm"
      />
      {state.fieldErrors?.draft_report && <p className="text-xs text-red-600">{state.fieldErrors.draft_report[0]}</p>}
      <div className="flex flex-wrap gap-2">
        <SubmitButton pendingText="Saving…">Save changes</SubmitButton>
        <Link href={`/dashboard/reports/${reportId}/print`} target="_blank" className={buttonClass("secondary")}>
          🖨️ Print / PDF
        </Link>
        <Button type="button" variant="ghost" loading={rebuilding} onClick={() => rebuild(language === "en" ? "fil" : "en")}>
          Rebuild in {language === "en" ? "Filipino" : "English"}
        </Button>
      </div>
      <p className="text-xs text-gray-500">
        Filled automatically from the template with facts from this report. Review and edit before printing or sending.
      </p>
    </form>
  );
}
