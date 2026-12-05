"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CATEGORIES, CATEGORY_LABELS, PUROKS, STATUSES, STATUS_LABELS } from "@/lib/constants";

const selectClass =
  "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30";

/** Filter dropdowns that update the URL (?status=…&purok=…&category=…) so filters can be shared and bookmarked. */
export function Filters({ extra }: { extra?: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  function set(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    router.replace(`${pathname}?${next.toString()}`);
  }

  const hasFilters = ["status", "purok", "category", "q"].some((k) => params.get(k));

  return (
    <div className="no-print mb-4 flex flex-wrap items-end gap-2">
      <label className="flex flex-col text-xs font-medium text-gray-600">
        Status
        <select className={selectClass} value={params.get("status") ?? ""} onChange={(e) => set("status", e.target.value)}>
          <option value="">All open</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{STATUS_LABELS[s]}</option>
          ))}
          <option value="all">All, including closed</option>
        </select>
      </label>
      <label className="flex flex-col text-xs font-medium text-gray-600">
        Purok
        <select className={selectClass} value={params.get("purok") ?? ""} onChange={(e) => set("purok", e.target.value)}>
          <option value="">All puroks</option>
          {PUROKS.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col text-xs font-medium text-gray-600">
        Category
        <select className={selectClass} value={params.get("category") ?? ""} onChange={(e) => set("category", e.target.value)}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
          ))}
        </select>
      </label>
      <form
        className="flex flex-col text-xs font-medium text-gray-600"
        onSubmit={(e) => {
          e.preventDefault();
          set("q", String(new FormData(e.currentTarget).get("q") ?? "").trim().toUpperCase());
        }}
      >
        Tracking code
        <input name="q" defaultValue={params.get("q") ?? ""} placeholder="BK-…" className={`${selectClass} w-32 font-mono uppercase`} />
      </form>
      {hasFilters && (
        <button type="button" onClick={() => router.replace(pathname)} className="px-2 py-2 text-sm font-semibold text-brand-700 hover:underline">
          Clear filters
        </button>
      )}
      {extra}
    </div>
  );
}
