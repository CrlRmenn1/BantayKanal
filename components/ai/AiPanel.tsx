"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useClassifier } from "@/lib/ai/useClassifier";
import { saveAiResult } from "@/lib/reports/ai-actions";
import { CATEGORY_LABELS } from "@/lib/constants";
import type { Category, Report } from "@/lib/types";
import { Button } from "@/components/ui/Button";

type Props = {
  reportId: string;
  photoUrl: string | null;
  ai: Pick<Report, "ai_status" | "ai_category" | "ai_is_waste" | "ai_confidence" | "ai_scores" | "ai_model">;
  canRun: boolean;
};

function ScoreBar({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  const pct = Math.round(value * 100);
  return (
    <div>
      <div className="flex justify-between text-xs">
        <span className={highlight ? "font-semibold text-gray-900" : "text-gray-600"}>{label}</span>
        <span className="tabular-nums text-gray-500">{pct}%</span>
      </div>
      <div className="mt-0.5 h-2 rounded-full bg-gray-100">
        <div
          className={`h-2 rounded-full ${highlight ? "bg-brand-600" : "bg-gray-300"}`}
          style={{ width: `${Math.max(pct, 1)}%` }}
        />
      </div>
    </div>
  );
}

/**
 * Shows the AI's suggestion for a report photo. The first time an official opens a
 * report, it runs the CLIP model in the browser and saves the result.
 */
export function AiPanel({ reportId, photoUrl, ai, canRun }: Props) {
  const router = useRouter();
  const { classify, phase, progress, error } = useClassifier();
  const [saving, setSaving] = useState(false);
  const started = useRef(false);

  async function run() {
    if (!photoUrl) return;
    setSaving(true);
    try {
      const result = await classify(photoUrl);
      const res = await saveAiResult(reportId, { ok: true, ...result });
      if (!res.ok) toast.error(res.message);
    } catch {
      await saveAiResult(reportId, { ok: false });
      toast.error("The AI could not classify this photo. Please classify it manually.");
    } finally {
      setSaving(false);
      router.refresh();
    }
  }

  useEffect(() => {
    if (canRun && ai.ai_status === "pending" && photoUrl && !started.current) {
      started.current = true;
      void run();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const busy = saving || phase === "loading-model" || phase === "running";
  const scores = ai.ai_scores ?? {};
  const categoryScores = Object.entries(scores)
    .filter(([k]) => k !== "not_waste")
    .sort((a, b) => b[1] - a[1]);

  return (
    <section className="rounded-xl border border-violet-200 bg-violet-50/60 p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-semibold text-violet-900">
          <span aria-hidden>✨</span> AI photo check
        </h3>
        <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-semibold text-violet-800">
          AI-suggested — verify
        </span>
      </div>

      {busy && (
        <div className="mt-3 text-sm text-violet-900">
          {phase === "loading-model" ? (
            <>
              <p>Loading the AI model{progress > 0 ? ` (${progress}%)` : ""}… The first time takes a minute; after that it is cached.</p>
              <div className="mt-2 h-2 rounded-full bg-violet-100">
                <div className="h-2 rounded-full bg-violet-500 transition-all" style={{ width: `${progress}%` }} />
              </div>
            </>
          ) : (
            <p>Analyzing the photo…</p>
          )}
        </div>
      )}

      {!busy && ai.ai_status === "pending" && (
        <p className="mt-2 text-sm text-gray-600">
          {photoUrl ? "Not analyzed yet." : "The photo is unavailable, so the AI cannot check it."}
        </p>
      )}

      {!busy && ai.ai_status === "failed" && (
        <p className="mt-2 text-sm text-amber-800">
          The AI could not classify this photo{error ? ` (${error})` : ""}. Please classify it manually.
        </p>
      )}

      {!busy && ai.ai_status === "done" && (
        <div className="mt-3 space-y-3">
          {ai.ai_is_waste === false ? (
            <p className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">
              ⚠️ This photo may not show waste or a drain (not-waste score {Math.round((scores.not_waste ?? 0) * 100)}%).
              Check it, and reject the report if it is not a valid photo.
            </p>
          ) : (
            <p className="text-sm text-gray-800">
              Looks like: <strong>{ai.ai_category ? CATEGORY_LABELS[ai.ai_category] : "—"}</strong>{" "}
              <span className="text-gray-500">({Math.round((ai.ai_confidence ?? 0) * 100)}% of the waste score)</span>
            </p>
          )}
          <div className="space-y-1.5">
            {categoryScores.map(([k, v], i) => (
              <ScoreBar key={k} label={CATEGORY_LABELS[k as Category] ?? k} value={v} highlight={i === 0} />
            ))}
            <ScoreBar label="Not waste" value={scores.not_waste ?? 0} />
          </div>
          <p className="text-[11px] text-gray-500">Model: {ai.ai_model} (runs in your browser)</p>
        </div>
      )}

      {canRun && photoUrl && !busy && (
        <Button type="button" variant="ghost" className="mt-2 !px-2 !py-1 text-xs" onClick={() => void run()}>
          {ai.ai_status === "pending" ? "Run AI check" : "Re-run AI check"}
        </Button>
      )}
    </section>
  );
}
