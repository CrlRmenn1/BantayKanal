import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { CreateOfficialForm, UserRow } from "@/components/admin/UserForms";
import { requireRole } from "@/lib/auth/session";
import type { Profile } from "@/lib/types";

export const metadata = { title: "Accounts" };

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { supabase, user } = await requireRole(["admin"]);
  const { show } = await searchParams;
  const showResidents = show === "residents";

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .in("role", showResidents ? ["resident"] : ["official", "admin"])
    .order("is_active", { ascending: false })
    .order("full_name")
    .returns<Profile[]>();
  const users = data ?? [];

  const tab = (active: boolean) =>
    `rounded-lg px-3 py-1.5 text-sm font-semibold ${active ? "bg-brand-700 text-white" : "bg-white text-gray-700 hover:bg-gray-100"}`;

  return (
    <div className="space-y-6">
      <PageHeader title="Accounts" description="Create official accounts, edit details, and deactivate accounts that should no longer have access." />

      {!showResidents && (
        <Card>
          <h2 className="mb-3 font-semibold text-brand-900">Add a barangay official</h2>
          <CreateOfficialForm />
        </Card>
      )}

      <div>
        <div className="mb-3 flex gap-2">
          <a href="/admin/users" className={tab(!showResidents)}>Officials &amp; admins</a>
          <a href="/admin/users?show=residents" className={tab(showResidents)}>Residents</a>
        </div>
        {error && <p className="text-sm text-red-600">Could not load accounts.</p>}
        {!error && users.length === 0 && <EmptyState title={showResidents ? "No residents yet" : "No officials yet"} />}
        <ul className="space-y-2">
          {users.map((u) => (
            <UserRow key={u.id} user={u} isSelf={u.id === user.id} />
          ))}
        </ul>
      </div>
    </div>
  );
}
