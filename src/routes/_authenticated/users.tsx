import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getStaffDirectory } from "@/lib/users.functions";
import { PageHeader, Panel, RouteError } from "@/components/page-bits";

const staffQuery = queryOptions({ queryKey: ["staff"], queryFn: () => getStaffDirectory() });

export const Route = createFileRoute("/_authenticated/users")({
  loader: ({ context }) => context.queryClient.ensureQueryData(staffQuery),
  head: () => ({ meta: [{ title: "Users — Asset Management System" }] }),
  pendingComponent: () => <p className="text-sm text-muted-foreground">Loading staff…</p>,
  errorComponent: ({ error }) => <RouteError error={error} />,
  notFoundComponent: () => <p>Not found.</p>,
  component: UsersPage,
});

function UsersPage() {
  const { data } = useSuspenseQuery(staffQuery);
  return (
    <>
      <PageHeader title="Users" subtitle={`${data.staff.length} staff accounts`} />
      <Panel>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground"><tr><th className="p-2">Name</th><th className="p-2">Email</th><th className="p-2">Designation</th><th className="p-2">Department</th><th className="p-2">Role</th><th className="p-2">Joined</th></tr></thead>
            <tbody>
              {data.staff.map((s) => (
                <tr key={s.id} className="border-t">
                  <td className="p-2 font-medium">{s.full_name || "—"}{s.id === data.currentUserId ? " (you)" : ""}</td>
                  <td className="p-2">{s.email}</td>
                  <td className="p-2">{s.designation || "—"}</td>
                  <td className="p-2">{s.department || "—"}</td>
                  <td className="p-2 capitalize">{s.roles.join(", ") || "user"}</td>
                  <td className="p-2">{new Date(s.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}
