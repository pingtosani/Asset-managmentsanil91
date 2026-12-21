import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { toast } from "sonner";
import { searchAssetLocations } from "@/lib/assets.functions";
import {
  changeTicketStatus,
  getTickets,
  raiseTicket,
  searchTicketAssets,
} from "@/lib/tickets.functions";
import {
  TICKET_FIELDS,
  REQUIRED_TICKET_FIELDS,
  ticketAssetDetails,
  LOCATION_CODE_FIELDS,
  matchingLocation,
  type LocationChoice,
  TICKET_STATUSES,
  TICKET_TYPES,
  type AssetChoice,
  type TicketStatus,
  type TicketRow,
  type TicketType,
} from "@/lib/tickets.shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErrorBanner, PageHeader, Panel, RouteError } from "@/components/page-bits";

const search = z.object({ status: z.string().optional(), type: z.string().optional() });
type Filter = { status?: TicketStatus; ticketType?: TicketType };
const toFilter = (s: { status?: string | undefined; type?: string | undefined }): Filter => ({
  ...((TICKET_STATUSES as readonly string[]).includes(s.status ?? "")
    ? { status: s.status as TicketStatus }
    : {}),
  ...((TICKET_TYPES as readonly string[]).includes(s.type ?? "")
    ? { ticketType: s.type as TicketType }
    : {}),
});
const ticketsQuery = (f: Filter) =>
  queryOptions({ queryKey: ["tickets", f], queryFn: () => getTickets({ data: f }) });

export const Route = createFileRoute("/_authenticated/tickets")({
  validateSearch: search,
  loaderDeps: ({ search }) => toFilter(search),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(ticketsQuery(deps)),
  head: () => ({
    meta: [
      { title: "Tickets — Asset Management System" },
      {
        name: "description",
        content: "Raise and manage asset tickets within your assigned regions.",
      },
      { property: "og:title", content: "Tickets — Asset Management System" },
      {
        property: "og:description",
        content: "Raise and manage asset tickets within your assigned regions.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  pendingComponent: () => <p className="text-sm text-muted-foreground">Loading tickets…</p>,
  errorComponent: ({ error }) => <RouteError error={error} />,
  notFoundComponent: () => <p>Not found.</p>,
  component: TicketsPage,
});

function TicketsPage() {
  const s = Route.useSearch();
  const filter = toFilter(s);
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(ticketsQuery(filter));
  const qc = useQueryClient();
  const change = useServerFn(changeTicketStatus);
  const status = useMutation({
    mutationFn: change,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tickets"] });
      void qc.invalidateQueries({ queryKey: ["reports"] });
      toast.success("Ticket updated");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Update failed"),
  });
  const [raiseType, setRaiseType] = useState<TicketType | null>(null);
  const [picker, setPicker] = useState(false);
  const [viewTicket, setViewTicket] = useState<TicketRow | null>(null);

  return (
    <>
      <PageHeader
        title="Tickets"
        subtitle={`${data.total} tickets`}
        actions={<Button onClick={() => setPicker(true)}>Raise ticket</Button>}
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <select
          aria-label="Status"
          className="h-9 rounded-md border bg-background px-2 text-sm"
          value={s.status ?? ""}
          onChange={(e) =>
            navigate({ to: ".", search: (p) => ({ ...p, status: e.target.value || undefined }) })
          }
        >
          <option value="">All statuses</option>
          {TICKET_STATUSES.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select
          aria-label="Type"
          className="h-9 rounded-md border bg-background px-2 text-sm"
          value={s.type ?? ""}
          onChange={(e) =>
            navigate({ to: ".", search: (p) => ({ ...p, type: e.target.value || undefined }) })
          }
        >
          <option value="">All types</option>
          {TICKET_TYPES.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <Button variant="ghost" onClick={() => navigate({ to: ".", search: {} })}>
          Reset Filters
        </Button>
      </div>
      <Panel>
        {data.rows.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            No tickets match these filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground">
                <tr>
                  <th className="p-2">#</th>
                  <th className="p-2">Type</th>
                  <th className="p-2">Asset</th>
                  <th className="p-2">Region</th>
                  <th className="p-2">Details</th>
                  <th className="p-2">Raised</th>
                  <th className="p-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((t) => (
                  <tr key={t.id} className="border-t align-top">
                    <td className="p-2 font-mono">TK-{t.ticketNumber}</td>
                    <td className="p-2">{t.ticketType}</td>
                    <td className="p-2">
                      <div className="font-medium">{t.farCode}</div>
                      <div className="text-xs text-muted-foreground">{t.assetDescription}</div>
                    </td>
                    <td className="p-2">{t.regionName ?? "—"}</td>
                    <td className="p-2 text-xs">
                      <Button size="sm" variant="outline" onClick={() => setViewTicket(t)}>
                        View details
                      </Button>
                    </td>
                    <td className="p-2 whitespace-nowrap">
                      {new Date(t.createdAt).toLocaleDateString()}
                    </td>
                    <td className="p-2">
                      {data.isAdmin ? (
                        <select
                          aria-label={`Status for TK-${t.ticketNumber}`}
                          className="h-8 rounded-md border bg-background px-1"
                          value={t.status}
                          onChange={(e) =>
                            status.mutate({
                              data: { id: t.id, status: e.target.value as TicketStatus },
                            })
                          }
                        >
                          {TICKET_STATUSES.map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-accent px-2 py-0.5 text-xs">{t.status}</span>
                          {t.status === "Open" ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                status.mutate({ data: { id: t.id, status: "Cancelled" } })
                              }
                            >
                              Cancel
                            </Button>
                          ) : null}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <Dialog open={picker} onOpenChange={setPicker}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Raise a ticket</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            {TICKET_TYPES.map((t) => (
              <Button
                key={t}
                variant="outline"
                className="h-16 whitespace-normal"
                onClick={() => {
                  setPicker(false);
                  setRaiseType(t);
                }}
              >
                {t}
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!viewTicket}
        onOpenChange={(open) => {
          if (!open) setViewTicket(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {viewTicket
                ? `TK-${viewTicket.ticketNumber} — ${viewTicket.ticketType}`
                : "Ticket details"}
            </DialogTitle>
          </DialogHeader>
          {viewTicket ? (
            <dl className="grid gap-4 sm:grid-cols-2">
              {TICKET_FIELDS[viewTicket.ticketType].map(([key, label]) => (
                <div key={key} className="min-w-0">
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="break-words whitespace-pre-wrap text-sm">
                    {viewTicket.details[key] ||
                      (key === "assetCode"
                        ? viewTicket.farCode
                        : key === "description"
                          ? viewTicket.assetDescription
                          : key === "remarks"
                            ? viewTicket.details["reason"]
                            : "") ||
                      "—"}
                  </dd>
                </div>
              ))}
              {Object.entries(viewTicket.details)
                .filter(
                  ([key, value]) =>
                    value &&
                    !TICKET_FIELDS[viewTicket.ticketType].some(([field]) => field === key) &&
                    key !== "reason",
                )
                .map(([key, value]) => (
                  <div key={key}>
                    <dt className="text-xs text-muted-foreground">{key}</dt>
                    <dd className="break-words text-sm">{value}</dd>
                  </div>
                ))}
            </dl>
          ) : null}
        </DialogContent>
      </Dialog>
      {raiseType ? <RaiseForm type={raiseType} onClose={() => setRaiseType(null)} /> : null}
    </>
  );
}

function RaiseForm({ type, onClose }: { type: TicketType; onClose: () => void }) {
  const [text, setText] = useState("");
  const [debounced, setDebounced] = useState("");
  const [asset, setAsset] = useState<AssetChoice | null>(null);
  const [details, setDetails] = useState<Record<string, string>>({});
  const searchFn = useServerFn(searchTicketAssets);
  const raise = useServerFn(raiseTicket);
  const qc = useQueryClient();
  useEffect(() => {
    const id = setTimeout(() => setDebounced(text.trim()), 300);
    return () => clearTimeout(id);
  }, [text]);
  const results = useQuery({
    queryKey: ["ticket-assets", debounced],
    queryFn: () => searchFn({ data: { search: debounced } }),
    enabled: debounced.length >= 2 && !asset,
  });
  const submit = useMutation({
    mutationFn: raise,
    onSuccess: (t) => {
      void qc.invalidateQueries({ queryKey: ["tickets"] });
      void qc.invalidateQueries({ queryKey: ["reports"] });
      toast.success(`Ticket TK-${t.ticketNumber} raised`);
      onClose();
    },
  });
  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{type}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (asset) submit.mutate({ data: { assetId: asset.id, ticketType: type, details } });
          }}
        >
          {asset ? (
            <div className="rounded-md border bg-accent/40 p-3 text-sm">
              <div className="font-medium">{asset.farCode}</div>
              <div className="text-muted-foreground">
                {asset.description} · S/N {asset.serialNumber ?? "—"}
              </div>
              <div className="text-muted-foreground">
                {asset.employeeName ?? "—"} ({asset.employeeId ?? "—"}) · {asset.branchName ?? "—"}
              </div>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setAsset(null);
                  setDetails((previous) => {
                    const next = { ...previous };
                    for (const key of Object.keys(ticketAssetDetails(asset))) delete next[key];
                    return next;
                  });
                }}
              >
                Change asset
              </Button>
            </div>
          ) : (
            <div>
              <label className="text-sm font-medium" htmlFor="asset-search">
                Search asset
              </label>
              <Input
                id="asset-search"
                placeholder="FAR code, serial number, description or employee"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              {results.data?.length ? (
                <ul className="mt-1 max-h-56 overflow-y-auto rounded-md border">
                  {results.data.map((a) => (
                    <li key={a.id}>
                      <button
                        type="button"
                        className="w-full p-2 text-left text-sm hover:bg-accent"
                        onClick={() => {
                          setAsset(a);
                          setDetails((previous) => ({ ...previous, ...ticketAssetDetails(a) }));
                        }}
                      >
                        <span className="font-medium">{a.farCode}</span> · {a.serialNumber ?? "—"}
                        <div className="text-xs text-muted-foreground">{a.description}</div>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : debounced.length >= 2 && results.isSuccess ? (
                <p className="mt-1 text-xs text-muted-foreground">No assets found.</p>
              ) : null}
            </div>
          )}
          {results.error ? (
            <ErrorBanner message="Couldn't search assets. Please try again." />
          ) : null}
          <p className="text-xs text-muted-foreground">
            Fields follow your Excel sheet order. Select an asset to fill its current details.
            Required fields are marked *.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {TICKET_FIELDS[type].map(([key, label]) => {
              const required = REQUIRED_TICKET_FIELDS[type].includes(key);
              const multiline = ["remarks", "assetNoteCode", "iom"].includes(key);
              const inputType = ["decommissionDate", "disposalDate"].includes(key)
                ? "date"
                : [
                      "disposalPrice",
                      "baseValue",
                      "roundedBaseValue",
                      "totalTax",
                      "cgst",
                      "sgst",
                      "depositAmount",
                    ].includes(key)
                  ? "number"
                  : "text";
              return (
                <div key={key} className="min-w-0">
                  <label className="mb-1 block text-sm font-medium" htmlFor={key}>
                    {label}
                    {required ? " *" : ""}
                  </label>
                  {LOCATION_CODE_FIELDS[key] ? (
                    <LocationNameInput
                      id={key}
                      label={label}
                      required={required}
                      value={details[key] ?? ""}
                      onChange={(value) => setDetails((previous) => ({
                        ...previous, [key]: value, [LOCATION_CODE_FIELDS[key]!]: "",
                      }))}
                      onResolve={(location) => setDetails((previous) => {
                        const codeKey = LOCATION_CODE_FIELDS[key]!;
                        if (previous[key] === location.name && previous[codeKey] === location.code) return previous;
                        return { ...previous, [key]: location.name, [codeKey]: location.code };
                      })}
                    />
                  ) : multiline ? (
                    <Textarea
                      id={key}
                      aria-label={label}
                      required={required}
                      maxLength={500}
                      value={details[key] ?? ""}
                      onChange={(e) => setDetails({ ...details, [key]: e.target.value })}
                    />
                  ) : (
                    <Input
                      id={key}
                      aria-label={label}
                      type={inputType}
                      step={inputType === "number" ? "any" : undefined}
                      required={required}
                      maxLength={500}
                      readOnly={key === "assetCode"}
                      value={details[key] ?? ""}
                      onChange={(e) => setDetails({ ...details, [key]: e.target.value })}
                    />
                  )}
                </div>
              );
            })}
          </div>
          {submit.error ? (
            <ErrorBanner
              message={
                submit.error instanceof Error ? submit.error.message : "Couldn't raise the ticket."
              }
            />
          ) : null}
          <Button type="submit" disabled={!asset || submit.isPending} className="w-full">
            {submit.isPending ? "Submitting…" : "Submit ticket"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function LocationNameInput({ id, label, required, value, onChange, onResolve }: {
  id: string;
  label: string;
  required: boolean;
  value: string;
  onChange: (value: string) => void;
  onResolve: (location: LocationChoice) => void;
}) {
  const [term, setTerm] = useState("");
  const [showChoices, setShowChoices] = useState(false);
  const searchLocations = useServerFn(searchAssetLocations);
  useEffect(() => {
    const timer = setTimeout(() => setTerm(value.trim()), 300);
    return () => clearTimeout(timer);
  }, [value]);
  const result = useQuery({
    queryKey: ["asset-location-search", term],
    queryFn: () => searchLocations({ data: { search: term } }),
    enabled: term.length >= 2 && showChoices,
  });
  useEffect(() => {
    if (!showChoices || !result.data || term !== value.trim()) return;
    const match = matchingLocation(value, result.data.locations, result.data.hasMore);
    if (match) onResolve(match);
  }, [value, term, result.data, showChoices, onResolve]);
  const current = term === value.trim() && value.trim().length >= 2;
  return (
    <div>
      <Input id={id} aria-label={label} required={required} maxLength={200}
        value={value} autoComplete="off"
        onFocus={() => setShowChoices(true)}
        onChange={(event) => { setShowChoices(true); onChange(event.target.value); }} />
      {showChoices && current && result.isFetching ? (
        <p className="mt-1 text-xs text-muted-foreground">Searching locations…</p>
      ) : null}
      {showChoices && current && !result.isFetching && result.data?.locations.length ? (
        <ul aria-label={`${label} suggestions`} className="mt-1 max-h-44 overflow-y-auto rounded-md border">
          {result.data.locations.map((location) => (
            <li key={JSON.stringify(location)}>
              <button type="button" className="w-full p-2 text-left text-sm hover:bg-accent"
                onClick={() => { onResolve(location); setShowChoices(false); }}>
                {location.name} · {location.code}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {showChoices && current && result.isSuccess && !result.data.locations.length ? (
        <p className="mt-1 text-xs text-muted-foreground">No matching asset master location. Check the name.</p>
      ) : null}
      {showChoices && current && result.data?.hasMore ? (
        <p className="mt-1 text-xs text-muted-foreground">Type more of the name to narrow the results.</p>
      ) : null}
      {showChoices && current && result.error ? <ErrorBanner message="Couldn't search locations. Please try again." /> : null}
    </div>
  );
}
