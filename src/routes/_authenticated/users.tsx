import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import { getStaffDirectory, saveAppUser } from "@/lib/users.functions";
import { ACCESS_ROLES, ROLE_LABELS, type AccessRole, type AppUserEntry } from "@/lib/access.shared";
import { PageHeader, Panel, RouteError, ErrorBanner } from "@/components/page-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const staffQuery = queryOptions({ queryKey: ["staff"], queryFn: () => getStaffDirectory() });

export const Route = createFileRoute("/_authenticated/users")({
  loader: ({ context }) => context.queryClient.ensureQueryData(staffQuery),
  head: () => ({
    meta: [
      { title: "Users — Asset Management System" },
      {
        name: "description",
        content: "Manage app users, access roles, assigned regions and active status.",
      },
      { property: "og:title", content: "Users — Asset Management System" },
      {
        property: "og:description",
        content: "Manage app users, access roles, assigned regions and active status.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  pendingComponent: () => <p className="text-sm text-muted-foreground">Loading app users…</p>,
  errorComponent: ({ error }) => <RouteError error={error} />,
  notFoundComponent: () => <p>Not found.</p>,
  component: UsersPage,
});

type FormState = {
  fullName: string;
  email: string;
  role: AccessRole;
  active: boolean;
  regions: string[];
};
const blank: FormState = { fullName: "", email: "", role: "user", active: true, regions: [] };

function UsersPage() {
  const { data } = useSuspenseQuery(staffQuery);
  const queryClient = useQueryClient();
  const save = useServerFn(saveAppUser);
  const [editing, setEditing] = useState<AppUserEntry | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(blank);
  const mutation = useMutation({
    mutationFn: save,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["staff"] });
      void queryClient.invalidateQueries({ queryKey: ["my-access"] });
      setOpen(false);
      toast.success(editing ? "User access updated" : "User access added");
    },
  });

  function openAdd() {
    setEditing(null);
    setForm(blank);
    mutation.reset();
    setOpen(true);
  }
  function openEdit(user: AppUserEntry) {
    setEditing(user);
    setForm({
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      active: user.active,
      regions: user.regions,
    });
    mutation.reset();
    setOpen(true);
  }
  function toggleRegion(region: string, checked: boolean) {
    setForm((current) => ({
      ...current,
      regions: checked
        ? [...current.regions, region]
        : current.regions.filter((item) => item !== region),
    }));
  }
  function submit() {
    mutation.mutate({
      data: {
        ...(editing ? { id: editing.id } : {}),
        ...form,
        regions: form.role === "super_admin" ? [] : form.regions,
      },
    });
  }

  return (
    <>
      <PageHeader
        title="Users"
        subtitle={`${data.users.length} people with app access`}
        actions={
          <Button onClick={openAdd}>
            <UserPlus className="size-4" /> Add person
          </Button>
        }
      />
      <Panel title="Two steps for each person" className="mb-4">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          <li>
            They create a sign-in account from the app’s Create account screen. Passwords are never
            managed here.
          </li>
          <li>
            Add that same email below, choose a role and regions, and keep Active switched on.
          </li>
        </ol>
      </Panel>
      <Panel>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="p-2">Name</th>
                <th className="p-2">Email</th>
                <th className="p-2">Role</th>
                <th className="p-2">Regions</th>
                <th className="p-2">Sign-in account</th>
                <th className="p-2">Active</th>
                <th className="p-2">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.users.map((user) => (
                <tr key={user.id} className="border-t align-top">
                  <td className="p-2 font-medium">
                    {user.fullName}
                    {user.userId === data.currentUserId ? " (you)" : ""}
                  </td>
                  <td className="p-2">{user.email}</td>
                  <td className="p-2 whitespace-nowrap">{ROLE_LABELS[user.role]}</td>
                  <td className="max-w-72 p-2" title={user.regions.join(", ")}>
                    {user.role === "super_admin"
                      ? "All regions"
                      : user.regions.length
                        ? `${user.regions.slice(0, 2).join(", ")}${user.regions.length > 2 ? ` +${user.regions.length - 2} more` : ""}`
                        : "No regions"}
                  </td>
                  <td className="p-2 text-xs text-muted-foreground">
                    {user.userId ? "Linked" : "Waiting for account"}
                  </td>
                  <td className="p-2">
                    <Badge variant={user.active ? "default" : "secondary"}>
                      {user.active ? "Active" : "Inactive"}
                    </Badge>
                  </td>
                  <td className="p-2">
                    <Button size="sm" variant="outline" onClick={() => openEdit(user)}>
                      Edit
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit user access" : "Add user access"}</DialogTitle>
            <DialogDescription>
              Use the same email as the person’s sign-in account. This does not create an account or
              password.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="access-name">Name</Label>
              <Input
                id="access-name"
                required
                maxLength={120}
                value={form.fullName}
                onChange={(event) => setForm({ ...form, fullName: event.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="access-email">Email</Label>
              <Input
                id="access-email"
                required
                type="email"
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Role</Label>
              <Select
                value={form.role}
                onValueChange={(role) => setForm({ ...form, role: role as AccessRole })}
              >
                <SelectTrigger aria-label="Role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ACCESS_ROLES.map((role) => (
                    <SelectItem key={role} value={role}>
                      {ROLE_LABELS[role]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {form.role === "user"
                  ? "Views assigned regions and raises tickets."
                  : form.role === "region_admin"
                    ? "Also edits assets and approves tickets in assigned regions."
                    : "Sees every region and manages users."}
              </p>
            </div>
            {form.role !== "super_admin" ? (
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">
                  Regions{" "}
                  <span className="font-normal text-muted-foreground">
                    ({form.regions.length} selected)
                  </span>
                </legend>
                <div className="grid max-h-56 gap-1 overflow-y-auto rounded-md border p-2 sm:grid-cols-2">
                  {data.availableRegions.map((region) => (
                    <label
                      key={region}
                      className="flex cursor-pointer items-start gap-2 rounded p-1.5 text-xs hover:bg-accent"
                    >
                      <Checkbox
                        checked={form.regions.includes(region)}
                        onCheckedChange={(checked) => toggleRegion(region, checked === true)}
                      />
                      <span>{region}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : null}
            <div className="flex items-center justify-between rounded-md border p-3">
              <div>
                <Label htmlFor="access-active">Active</Label>
                <p className="text-xs text-muted-foreground">
                  Inactive people cannot open app data.
                </p>
              </div>
              <Switch
                id="access-active"
                checked={form.active}
                onCheckedChange={(active) => setForm({ ...form, active })}
              />
            </div>
            {mutation.error ? (
              <ErrorBanner
                message={
                  mutation.error instanceof Error
                    ? mutation.error.message
                    : "Couldn't save user access."
                }
              />
            ) : null}
            <Button className="w-full" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : editing ? "Save changes" : "Add access"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
