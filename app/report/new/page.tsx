import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { ReportForm } from "@/components/reports/ReportForm";
import { requireRole } from "@/lib/auth/session";

export const metadata = { title: "New report" };

export default async function NewReportPage() {
  await requireRole(["resident"]);
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Report a clogged drain or dumping"
        description="It takes about a minute. You will get a tracking code at the end."
      />
      <Card>
        <ReportForm />
      </Card>
    </div>
  );
}
