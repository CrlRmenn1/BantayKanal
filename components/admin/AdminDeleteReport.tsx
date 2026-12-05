"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { adminDeleteReport } from "@/lib/admin/actions";
import { ConfirmButton } from "@/components/ui/ConfirmDialog";

export function AdminDeleteReport({ reportId, code }: { reportId: string; code: string }) {
  const router = useRouter();
  return (
    <ConfirmButton
      label="Delete report"
      className="w-full"
      title={`Delete report ${code}?`}
      body="This permanently removes the report, its photos, timeline, cleanup record and rating. This cannot be undone."
      onConfirm={async () => {
        const res = await adminDeleteReport(reportId);
        if (res.ok) {
          toast.success(res.message);
          router.push("/dashboard");
        } else toast.error(res.message);
      }}
    />
  );
}
