import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Alert } from "@/components/ui/Alert";
import { StatusBadge } from "@/components/reports/StatusBadge";
import { StatusTimeline } from "@/components/reports/StatusTimeline";
import { createClient } from "@/lib/supabase/server";
import { CATEGORY_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import type { TrackResult } from "@/lib/types";

export const metadata = { title: "Track a report" };

const CODE_PATTERN = /^BK-[A-Z0-9]{6}$/;

export default async function TrackPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code: raw } = await searchParams;
  const code = raw?.trim().toUpperCase() ?? "";
  let result: TrackResult | null = null;
  let error: string | null = null;

  if (code) {
    if (!CODE_PATTERN.test(code)) {
      error = "Tracking codes look like BK-7F3K2Q. Please check the code and try again.";
    } else {
      const supabase = await createClient();
      // track_report() only returns the status timeline: no photo, note or reporter details.
      const { data, error: rpcError } = await supabase.rpc("track_report", { code });
      if (rpcError) error = "We could not check the status right now. Please try again.";
      else if (!data) error = `No report found with code ${code}.`;
      else result = data as TrackResult;
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Track a report" description="Enter the tracking code you received. No login needed." />
      <Card>
        <form className="flex flex-col gap-2 sm:flex-row" action="/track">
          <label htmlFor="code" className="sr-only">Tracking code</label>
          <input
            id="code"
            name="code"
            defaultValue={code}
            placeholder="BK-7F3K2Q"
            autoCapitalize="characters"
            className="flex-1 rounded-lg border border-gray-300 px-3 py-2.5 font-mono text-base uppercase tracking-widest focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
          />
          <button className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
            Check status
          </button>
        </form>
      </Card>

      {error && <div className="mt-4"><Alert tone="error">{error}</Alert></div>}

      {result && (
        <Card className="mt-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono text-lg font-bold text-brand-900">{result.tracking_code}</p>
              <p className="text-sm text-gray-700">
                {CATEGORY_LABELS[result.category]} · {result.purok}
              </p>
              <p className="text-xs text-gray-500">Reported {formatDate(result.created_at)}</p>
            </div>
            <StatusBadge status={result.status} />
          </div>
          {result.status === "scheduled" && result.scheduled_date && (
            <p className="mt-3 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">
              Cleanup scheduled for {formatDate(result.scheduled_date)}
            </p>
          )}
          <div className="mt-4">
            <StatusTimeline history={result.history} current={result.status} />
          </div>
        </Card>
      )}
    </div>
  );
}
