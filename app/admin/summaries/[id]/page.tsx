import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { PrintButton } from "@/components/dashboard/PrintButton";

export const metadata = { title: "Print weekly summary" };

export default async function PrintSummaryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireRole(["admin"]);
  const { data } = await supabase.from("weekly_summaries").select("content").eq("id", id).maybeSingle();
  if (!data) notFound();
  return (
    <div className="mx-auto max-w-2xl">
      <div className="no-print mb-4 flex justify-end">
        <PrintButton />
      </div>
      <pre className="whitespace-pre-wrap rounded-lg border border-gray-200 bg-white p-8 font-mono text-sm leading-relaxed text-black print:border-0 print:p-0">
        {data.content}
      </pre>
    </div>
  );
}
