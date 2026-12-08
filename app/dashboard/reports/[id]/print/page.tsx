import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { PrintButton } from "@/components/dashboard/PrintButton";

export const metadata = { title: "Print formal report" };

export default async function PrintReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireRole(["official", "admin"]);
  const { data } = await supabase.from("reports").select("tracking_code, draft_report").eq("id", id).maybeSingle();
  if (!data?.draft_report) notFound();

  return (
    <div className="mx-auto max-w-2xl">
      <div className="no-print mb-4 flex justify-end">
        <PrintButton />
      </div>
      <article className="whitespace-pre-wrap rounded-lg border border-gray-200 bg-white p-8 font-serif text-[15px] leading-relaxed text-black print:border-0 print:p-0">
        {data.draft_report}
      </article>
    </div>
  );
}
