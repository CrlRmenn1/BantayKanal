"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/constants";

const inputClass =
  "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30";

export function MapFilters({ from, to }: { from: string; to: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  function set(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    router.replace(`${pathname}?${next.toString()}`);
  }

  return (
    <div className="no-print mb-4 flex flex-wrap items-end gap-2">
      <label className="flex flex-col text-xs font-medium text-gray-600">
        From
        <input type="date" className={inputClass} value={from} max={to} onChange={(e) => set("from", e.target.value)} />
      </label>
      <label className="flex flex-col text-xs font-medium text-gray-600">
        To
        <input type="date" className={inputClass} value={to} min={from} onChange={(e) => set("to", e.target.value)} />
      </label>
      <label className="flex flex-col text-xs font-medium text-gray-600">
        Category
        <select className={inputClass} value={params.get("category") ?? ""} onChange={(e) => set("category", e.target.value)}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2 py-2 text-sm text-gray-700">
        <input
          type="checkbox"
          className="accent-brand-600"
          checked={params.get("closed") === "1"}
          onChange={(e) => set("closed", e.target.checked ? "1" : "")}
        />
        Include cleared &amp; rejected
      </label>
    </div>
  );
}
