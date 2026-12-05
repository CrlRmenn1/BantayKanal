const styles = [
  "",
  "bg-gray-100 text-gray-700",
  "bg-lime-100 text-lime-800",
  "bg-yellow-100 text-yellow-900",
  "bg-orange-100 text-orange-900",
  "bg-red-600 text-white",
];

/** Urgency 1–5. When `suggested` is true, the value is still the automatic suggestion. */
export function UrgencyBadge({ value, suggested = false }: { value: number | null; suggested?: boolean }) {
  if (value == null) return <span className="text-xs text-gray-400">—</span>;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold ${styles[value]} ${suggested ? "outline outline-1 outline-dashed outline-violet-400" : ""}`}
      title={suggested ? "Suggested by the triage rules — verify" : "Verified by an official"}
    >
      U{value}
      {suggested && <span className="font-normal opacity-80">?</span>}
    </span>
  );
}

export function SuggestedBadge({ label = "AI-suggested — verify" }: { label?: string }) {
  return (
    <span className="inline-flex rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-semibold text-violet-800">
      {label}
    </span>
  );
}
