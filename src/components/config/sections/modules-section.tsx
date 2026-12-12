"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { RENTER_FILTERS, SUPPLIER_COST_BASES, VEHICLE_FILTERS, type ModuleKey, type PlatformMeta, type RenterFilter, type SupplierCostBasis, type TenantConfig, type VehicleFilter } from "@/lib/contract";
import { cn } from "@/lib/utils";
import { Field, NumberField, SwitchField, TextField } from "../field";
import { LinesTextarea } from "../lines-textarea";
import type { SectionProps } from "../types";

type ReservationMode = TenantConfig["modules"]["rentals"]["reservationMode"];
type ExtraDaysPricing = NonNullable<TenantConfig["modules"]["rentals"]["extraDaysPricing"]>;

const RENTER_FILTER_LABELS: Record<RenterFilter, { label: string; hint: string }> = {
  nationality: { label: "Nationality", hint: "Filter clients by country or nationality" },
  active: { label: "Active", hint: "Clients with an active or reserved rental" },
  inactive: { label: "Inactive", hint: "Clients with no active or reserved rentals" },
  currentlyHired: { label: "Currently hired", hint: "Clients with a vehicle currently out on rent" },
  repeatClients: { label: "Repeat clients", hint: "Clients who hired more than once" },
  outstandingBalance: { label: "Outstanding balance", hint: "Clients with unpaid rental or deposit balances" },
  depositHeld: { label: "Deposit held", hint: "Clients with an unrefunded vehicle deposit" },
};

const SUPPLIER_COST_BASIS_LABELS: Record<SupplierCostBasis, { label: string; hint: string }> = {
  DAILY: { label: "Daily", hint: "Amount × billable days on each booking" },
  MONTHLY: { label: "Monthly", hint: "Lease accrued over the contract period, rented or not" },
  FIXED: { label: "Fixed", hint: "Flat amount on each booking" },
};

const VEHICLE_FILTER_LABELS: Record<VehicleFilter, { label: string; hint: string }> = {
  status: { label: "Availability", hint: "Available, rented out or in maintenance" },
  transmission: { label: "Transmission", hint: "Automatic or manual. Hidden when the field is off" },
  fuelType: { label: "Fuel type", hint: "Petrol, diesel, hybrid or electric. Hidden when the field is off" },
  ownership: { label: "Own fleet / third-party", hint: "Only shows when third-party tracking is on" },
  make: { label: "Make", hint: "The makes in the fleet. Only shows with more than one" },
  documentAlerts: { label: "Document alerts", hint: "Expired or expiring documents. Needs vehicle document types" },
};

/** How the module list is grouped: by what the modules are for. Modules the backend adds later fall into "Add-ons". */
const MODULE_GROUPS: Array<{ title: string; keys: ModuleKey[] }> = [
  { title: "Daily operations", keys: ["dashboard", "vehicles", "renters", "rentals", "calendar"] },
  { title: "Money", keys: ["payments", "costs", "suppliers"] },
  { title: "Add-ons", keys: ["fuelLogs", "whatsappDigest", "guestPortal"] },
];

export function ModulesSection(props: SectionProps) {
  const { config, update, issueCount, meta } = props;
  const byKey = new Map(meta.modules.map((m) => [m.key, m]));
  const grouped = new Set(MODULE_GROUPS.flatMap((g) => g.keys));
  const groups = MODULE_GROUPS.map((g) => ({ ...g, keys: g.keys.filter((k) => byKey.has(k)) }));
  const others = meta.modules.filter((m) => !grouped.has(m.key)).map((m) => m.key);
  if (others.length) groups[groups.length - 1].keys.push(...others);

  // Open the first module with a problem, so a failed publish lands on it.
  const [selected, setSelected] = useState<ModuleKey>(
    () => meta.modules.find((m) => issueCount(`modules.${m.key}`) > 0)?.key ?? meta.modules[0]?.key ?? "dashboard",
  );
  const labelOf = (key: ModuleKey) => byKey.get(key)?.label ?? key;
  const onCount = meta.modules.filter((m) => config.modules[m.key].enabled).length;

  const toggle = (key: ModuleKey, enabled: boolean) =>
    update((d) => {
      d.modules[key].enabled = enabled;
      // Keep the config valid: an enabled tab module must be reachable from navigation.
      const mod = byKey.get(key);
      if (enabled && mod?.tab && !d.navigation.some((item) => item.module === key)) {
        const item = { module: key, label: mod.label };
        // Suppliers sits between Rentals and Calendar when both are present.
        if (key === "suppliers") {
          const afterRentals = d.navigation.findIndex((n) => n.module === "rentals");
          if (afterRentals >= 0) d.navigation.splice(afterRentals + 1, 0, item);
          else d.navigation.push(item);
        } else {
          d.navigation.push(item);
        }
      }
    });

  const mod = byKey.get(selected);

  return (
    <div className="space-y-4">
      <p className="max-w-prose text-sm text-muted-foreground">
        {onCount} of {meta.modules.length} modules are on. A module that&apos;s off disappears from the tenant app, its API routes return 404, and
        permissions tied to it are dropped from every role.
      </p>

      <div className="grid gap-6 md:grid-cols-[15rem_1fr]">
        <nav aria-label="Modules" className="space-y-4 md:sticky md:top-4 md:self-start">
          {groups.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="px-2 text-xs font-medium text-muted-foreground">{group.title}</p>
              <ul className="space-y-0.5">
                {group.keys.map((key) => {
                  const enabled = config.modules[key].enabled;
                  const issues = issueCount(`modules.${key}`);
                  const current = key === selected;
                  return (
                    <li key={key}>
                      <button
                        type="button"
                        onClick={() => setSelected(key)}
                        aria-current={current ? "true" : undefined}
                        className={cn(
                          "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                          current ? "bg-secondary font-medium text-secondary-foreground" : "text-foreground hover:bg-muted/60",
                        )}
                      >
                        <span aria-hidden className={cn("size-2 shrink-0 rounded-full", enabled ? "bg-emerald-500" : "border border-muted-foreground/50")} />
                        <span className={cn("min-w-0 flex-1 truncate", !enabled && !current && "text-muted-foreground")}>{labelOf(key)}</span>
                        <span className="sr-only">{enabled ? "on" : "off"}</span>
                        {issues > 0 && (
                          <Badge variant="destructive" className="h-4 min-w-4 px-1 text-[10px]" aria-label={`${issues} problem${issues === 1 ? "" : "s"}`}>
                            {issues}
                          </Badge>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {mod && <ModuleDetail key={mod.key} mod={mod} onToggle={(on) => toggle(mod.key, on)} onSelect={setSelected} labelOf={labelOf} {...props} />}
      </div>
    </div>
  );
}

/** The selected module: what it is, what it depends on, its switch, and its settings in groups. */
function ModuleDetail({
  mod,
  onToggle,
  onSelect,
  labelOf,
  ...props
}: SectionProps & {
  mod: PlatformMeta["modules"][number];
  onToggle: (on: boolean) => void;
  onSelect: (key: ModuleKey) => void;
  labelOf: (key: ModuleKey) => string;
}) {
  const { config, meta, issue } = props;
  const enabled = config.modules[mod.key].enabled;
  const error = issue(`modules.${mod.key}.enabled`);
  const missing = mod.requires.filter((key) => !config.modules[key].enabled);
  const dependents = meta.modules.filter((m) => m.requires.includes(mod.key)).map((m) => m.key);
  const groups = moduleSettings(mod.key, props);

  const moduleLinks = (keys: ModuleKey[]) =>
    keys.map((key, i) => (
      <span key={key}>
        {i > 0 && ", "}
        <button type="button" onClick={() => onSelect(key)} className="font-medium text-foreground underline-offset-2 hover:underline">
          {labelOf(key)}
        </button>
      </span>
    ));

  return (
    <section aria-labelledby="module-title" className={cn("min-w-0 rounded-lg border", error && "border-destructive/50")}>
      <header className="flex items-start justify-between gap-4 p-4">
        <div className="min-w-0 space-y-1">
          <h3 id="module-title" className="text-base font-semibold">
            {mod.label}
          </h3>
          <p className="max-w-prose text-sm text-muted-foreground">{mod.description}</p>
          <p className="text-xs text-muted-foreground">{mod.tab ? "Has its own tab in the tenant app's menu." : "Works inside other screens; no menu tab of its own."}</p>
          {mod.requires.length > 0 && <p className="text-xs text-muted-foreground">Needs {moduleLinks(mod.requires)}.</p>}
          {dependents.length > 0 && <p className="text-xs text-muted-foreground">Needed by {moduleLinks(dependents)}.</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2 pt-0.5">
          <Label htmlFor={`module-${mod.key}`} className="text-sm text-muted-foreground">
            {enabled ? "On" : "Off"}
          </Label>
          <Switch id={`module-${mod.key}`} checked={enabled} onCheckedChange={onToggle} />
        </div>
      </header>

      {(error || (enabled && missing.length > 0)) && (
        <div className="space-y-1 px-4 pb-3">
          {error && <p className="text-sm text-destructive">{error}</p>}
          {enabled && missing.length > 0 && (
            <p className="text-sm text-amber-700 dark:text-amber-500">Turn on {moduleLinks(missing)} too, or this config won&apos;t publish.</p>
          )}
        </div>
      )}

      <Separator />

      <div className="p-4">
        {!enabled ? (
          <p className="text-sm text-muted-foreground">
            Off. {groups.length > 0 ? "Turn it on to change its settings." : "It has no settings."}
            {dependents.some((key) => config.modules[key].enabled) && (
              <> Turn off {moduleLinks(dependents.filter((key) => config.modules[key].enabled))} first, or this config won&apos;t publish.</>
            )}
          </p>
        ) : groups.length === 0 ? (
          <p className="text-sm text-muted-foreground">On. This module has no settings.</p>
        ) : (
          <div className="divide-y">
            {groups.map((group) => (
              <div key={group.title} className="grid gap-4 py-5 first:pt-0 last:pb-0 lg:grid-cols-[13rem_1fr] lg:gap-8">
                <div className="space-y-1">
                  <h4 className="text-sm font-medium">{group.title}</h4>
                  {group.description && <p className="text-xs text-muted-foreground">{group.description}</p>}
                </div>
                <div className="grid min-w-0 gap-5">{group.content}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

type SettingsGroup = { title: string; description?: string; content: React.ReactNode };

/** A module's settings, in named groups. Modules without settings have none. */
function moduleSettings(moduleKey: ModuleKey, { config, update, issue, meta }: SectionProps): SettingsGroup[] {
  const m = config.modules;

  switch (moduleKey) {
    case "vehicles":
      return [
        {
          title: "Maintenance",
          content: (
            <NumberField
              id="vehicles-serviceIntervalKm"
              label="Service interval"
              suffix="km"
              min={1}
              hint="Drives the service-due warning on the dashboard."
              value={m.vehicles.serviceIntervalKm}
              onChange={(v) => update((d) => { d.modules.vehicles.serviceIntervalKm = v; })}
              error={issue("modules.vehicles.serviceIntervalKm")}
            />
          ),
        },
        {
          title: "Pricing",
          content: (
            <SwitchField
              id="vehicles-rateOnVehicle"
              label="Require daily rate on vehicle"
              description="Off: staff enter the rate when making a booking instead of storing it on the vehicle."
              checked={m.vehicles.rateOnVehicle ?? true}
              onCheckedChange={(v) => update((d) => { d.modules.vehicles.rateOnVehicle = v; })}
            />
          ),
        },
        {
          title: "Third-party vehicles",
          description: "Vehicles rented in from suppliers, and what the tenant pays for them.",
          content: (
            <>
              <SwitchField
                id="vehicles-thirdPartyVehicles"
                label="Third-party vehicle tracking"
                description="Marks vehicles as owned or supplier-sourced, records what the tenant pays the supplier (daily, monthly or fixed), adds the supplier cost to those bookings and finance, and breaks profit into gross and net."
                checked={m.vehicles.thirdPartyVehicles ?? false}
                onCheckedChange={(v) => update((d) => { d.modules.vehicles.thirdPartyVehicles = v; })}
              />
              {m.vehicles.thirdPartyVehicles && <SupplierCostSettings config={config} update={update} issue={issue} />}
            </>
          ),
        },
        {
          title: "Fleet filters",
          description: "What staff can filter the fleet tab by.",
          content: <FleetFilterSettings config={config} update={update} issue={issue} />,
        },
      ];
    case "renters":
      return [
        {
          title: "Client list",
          description: "How staff find clients on the Client Profiles page.",
          content: (
            <>
              <SwitchField
                id="renters-search"
                label="Client search bar"
                description="Search by name, phone, ID or email."
                checked={m.renters.search ?? true}
                onCheckedChange={(v) => update((d) => { d.modules.renters.search = v; })}
              />
              <RenterFilterSettings config={config} update={update} issue={issue} />
            </>
          ),
        },
      ];
    case "rentals":
      return [
        {
          title: "Bookings",
          content: (
            <>
              <Field
                label="Reservation mode"
                htmlFor="rentals-reservationMode"
                hint="Specific plate keeps today’s flow. Make & model lets staff hold a class and assign a registration later."
                error={issue("modules.rentals.reservationMode")}
              >
                <Select
                  value={m.rentals.reservationMode ?? "specificVehicle"}
                  onValueChange={(v) => update((d) => { d.modules.rentals.reservationMode = v as ReservationMode; })}
                >
                  <SelectTrigger id="rentals-reservationMode" className="w-full sm:max-w-md">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="specificVehicle">Specific vehicle (registration required)</SelectItem>
                    <SelectItem value="vehicleClass">Make &amp; model (assign plate later)</SelectItem>
                    <SelectItem value="both">Both (staff choose per booking)</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <SwitchField
                id="rentals-hideBookingPricingWithoutFinancials"
                label="Hide booking prices from Staff"
                description="Staff can still manage bookings and record payments, but won’t see rates, totals, deposits, supplier costs, or amounts owed. Owners and accountants keep full access."
                checked={m.rentals.hideBookingPricingWithoutFinancials ?? false}
                onCheckedChange={(v) => update((d) => { d.modules.rentals.hideBookingPricingWithoutFinancials = v; })}
              />
            </>
          ),
        },
        {
          title: "Inspections",
          description: "Photos taken when a vehicle goes out and comes back.",
          content: (
            <>
              <Field
                label="Inspection photo points"
                htmlFor="rentals-inspectionPoints"
                hint="One per line, captured at pickup and drop."
                error={
                  issue("modules.rentals.inspectionPoints") ??
                  firstIssueUnder(issue, "modules.rentals.inspectionPoints", m.rentals.inspectionPoints.length)
                }
              >
                <LinesTextarea
                  id="rentals-inspectionPoints"
                  rows={6}
                  value={m.rentals.inspectionPoints}
                  onChange={(v) => update((d) => { d.modules.rentals.inspectionPoints = v; })}
                  invalid={!!issue("modules.rentals.inspectionPoints")}
                />
              </Field>
              <SwitchField
                id="rentals-requirePickupInspection"
                label="Require pickup inspection"
                description="Block handover until every point has a photo."
                checked={m.rentals.requirePickupInspection}
                onCheckedChange={(v) => update((d) => { d.modules.rentals.requirePickupInspection = v; })}
              />
              <SwitchField
                id="rentals-requireDropInspection"
                label="Require drop inspection"
                description="Block closing a rental until return photos are in."
                checked={m.rentals.requireDropInspection}
                onCheckedChange={(v) => update((d) => { d.modules.rentals.requireDropInspection = v; })}
              />
            </>
          ),
        },
        {
          title: "Extra days",
          description: "Days added after booking: extensions and late returns.",
          content: (
            <>
              <Field
                label="Extra days pricing"
                htmlFor="rentals-extraDaysPricing"
                hint="Applies when staff extend an active rental, or a vehicle comes back after its return date."
                error={issue("modules.rentals.extraDaysPricing")}
              >
                <Select
                  value={m.rentals.extraDaysPricing ?? "customRate"}
                  onValueChange={(v) => update((d) => { d.modules.rentals.extraDaysPricing = v as ExtraDaysPricing; })}
                >
                  <SelectTrigger id="rentals-extraDaysPricing" className="w-full sm:max-w-md">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="customRate">Custom rate (staff choose a rate for the extra days)</SelectItem>
                    <SelectItem value="dailyRatePlusLateFee">Daily rate + optional late fee</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              {m.rentals.extraDaysPricing === "dailyRatePlusLateFee" && (
                <NumberField
                  id="rentals-defaultLateFee"
                  label="Default late fee"
                  suffix={config.locale.currency}
                  min={0}
                  hint="Pre-filled as a one-off fee when a vehicle comes back late. Staff can change or clear it. 0 = no fee by default."
                  value={m.rentals.defaultLateFee ?? 0}
                  onChange={(v) => update((d) => { d.modules.rentals.defaultLateFee = v; })}
                  error={issue("modules.rentals.defaultLateFee")}
                />
              )}
            </>
          ),
        },
      ];
    case "costs":
      return [
        {
          title: "Bills",
          content: (
            <SwitchField
              id="costs-requireBillUpload"
              label="Require a bill upload"
              description="Cost entries need an attached invoice or receipt."
              checked={m.costs.requireBillUpload}
              onCheckedChange={(v) => update((d) => { d.modules.costs.requireBillUpload = v; })}
            />
          ),
        },
      ];
    case "whatsappDigest":
      return [
        {
          title: "Delivery",
          description: "When the digest goes out, and to whom. The WhatsApp connection is set on the tenant's page.",
          content: (
            <>
              <TextField
                id="whatsapp-cron"
                label="Schedule (cron)"
                mono
                hint={`Runs in ${config.locale.timezone}. 0 8 * * 1 = Mondays 08:00.`}
                value={m.whatsappDigest.cron}
                onChange={(v) => update((d) => { d.modules.whatsappDigest.cron = v; })}
                error={issue("modules.whatsappDigest.cron")}
                className="sm:max-w-xs"
              />
              <Field
                label="Recipients"
                htmlFor="whatsapp-recipients"
                hint="One number per line in international format."
                error={issue("modules.whatsappDigest.recipients") ?? firstIssueUnder(issue, "modules.whatsappDigest.recipients", m.whatsappDigest.recipients.length)}
              >
                <LinesTextarea
                  id="whatsapp-recipients"
                  rows={3}
                  placeholder="+94770000000"
                  value={m.whatsappDigest.recipients}
                  onChange={(v) => update((d) => { d.modules.whatsappDigest.recipients = v; })}
                />
              </Field>
            </>
          ),
        },
      ];
    case "guestPortal":
      return [
        {
          title: "Registration",
          description: "Who can sign up through the public booking page, and what they upload.",
          content: (
            <>
              <div className="space-y-3">
                {meta.residentTypes.map((type) => (
                  <SwitchField
                    key={type}
                    id={`guestPortal-${type}`}
                    label={type === "local" ? "Local residents can self-register" : "Tourists can self-register"}
                    checked={m.guestPortal.residentTypes.includes(type)}
                    onCheckedChange={(on) =>
                      update((d) => {
                        const types = new Set(d.modules.guestPortal.residentTypes);
                        if (on) types.add(type);
                        else types.delete(type);
                        d.modules.guestPortal.residentTypes = meta.residentTypes.filter((t) => types.has(t));
                      })
                    }
                  />
                ))}
                {issue("modules.guestPortal.residentTypes") && <p className="text-xs text-destructive">{issue("modules.guestPortal.residentTypes")}</p>}
              </div>
              <SwitchField
                id="guestPortal-requireDocumentUpload"
                label="Require document photos"
                description="Guests attach ID and licence scans when registering."
                checked={m.guestPortal.requireDocumentUpload}
                onCheckedChange={(v) => update((d) => { d.modules.guestPortal.requireDocumentUpload = v; })}
              />
            </>
          ),
        },
      ];
    default:
      return [];
  }
}

/** Surfaces an error on any item of a list field (e.g. recipients[1]) next to the list. */
function firstIssueUnder(issue: SectionProps["issue"], path: string, length: number) {
  for (let i = 0; i < length; i++) {
    const message = issue(`${path}[${i}]`);
    if (message) return `Line ${i + 1}: ${message}`;
  }
  return undefined;
}

/**
 * Which filters the tenant app's fleet tab offers next to its search bar: the
 * built-in ones, and vehicle custom fields of type select or yes/no.
 */
function FleetFilterSettings({ config, update, issue }: Pick<SectionProps, "config" | "update" | "issue">) {
  const filters = config.modules.vehicles.filters ?? { builtIn: VEHICLE_FILTERS, customFields: [] };
  const eligible = config.fields.vehicles.custom.filter((field) => field.type === "select" || field.type === "boolean");
  // Filters naming a field that was removed or changed type: shown so they can be turned off (publishing rejects them).
  const stale = filters.customFields.filter((key) => !eligible.some((field) => field.key === key));
  const customError = filters.customFields.map((_, i) => issue(`modules.vehicles.filters.customFields[${i}]`)).find(Boolean);

  const edit = (mutate: (filters: { builtIn: VehicleFilter[]; customFields: string[] }) => void) =>
    update((d) => {
      const current = d.modules.vehicles.filters ?? { builtIn: [...VEHICLE_FILTERS], customFields: [] };
      mutate(current);
      d.modules.vehicles.filters = current;
    });
  const toggleBuiltIn = (filter: VehicleFilter) =>
    edit((f) => {
      const next = f.builtIn.includes(filter) ? f.builtIn.filter((x) => x !== filter) : [...f.builtIn, filter];
      // Keep the canonical order so the published config diff stays tidy.
      f.builtIn = VEHICLE_FILTERS.filter((x) => next.includes(x));
    });
  const toggleCustom = (key: string) =>
    edit((f) => {
      f.customFields = f.customFields.includes(key) ? f.customFields.filter((x) => x !== key) : [...f.customFields, key];
    });

  const toggleClass = (on: boolean) =>
    cn(
      "rounded-md border px-3 py-2 text-left text-sm transition-colors",
      on ? "border-primary bg-primary/5" : "bg-background text-muted-foreground hover:bg-muted/50",
    );

  return (
    <>
      <Field
        label="Fleet filters"
        htmlFor="vehicles-filters"
        hint="Filters on the fleet tab, next to its search bar (by plate or make and model, always there). A filter that can't apply to this tenant stays hidden."
        error={issue("modules.vehicles.filters.builtIn")}
        className="sm:col-span-2"
      >
        <div id="vehicles-filters" role="group" className="grid gap-2 sm:grid-cols-3">
          {VEHICLE_FILTERS.map((filter) => {
            const on = filters.builtIn.includes(filter);
            const { label, hint } = VEHICLE_FILTER_LABELS[filter];
            return (
              <button key={filter} type="button" aria-pressed={on} onClick={() => toggleBuiltIn(filter)} className={toggleClass(on)}>
                <span className="font-medium">{label}</span>
                <span className="block text-xs text-muted-foreground">{hint}</span>
              </button>
            );
          })}
        </div>
      </Field>
      <Field
        label="Custom field filters"
        htmlFor="vehicles-filters-custom"
        hint="Vehicle custom fields of type choice list or yes/no that staff can filter by."
        error={customError}
        className="sm:col-span-2"
      >
        {eligible.length === 0 && stale.length === 0 ? (
          <p id="vehicles-filters-custom" className="text-sm text-muted-foreground">
            Add a choice list or yes/no field under Fields → Vehicles to filter by it.
          </p>
        ) : (
          <div id="vehicles-filters-custom" role="group" className="grid gap-2 sm:grid-cols-3">
            {eligible.map((field) => {
              const on = filters.customFields.includes(field.key);
              return (
                <button key={field.key} type="button" aria-pressed={on} onClick={() => toggleCustom(field.key)} className={toggleClass(on)}>
                  <span className="font-medium">{field.label || field.key}</span>
                  <span className="block text-xs text-muted-foreground">
                    {field.type === "select" ? "Choice list" : "Yes/no"}
                    {field.active ? "" : " · field is off, so hidden"}
                  </span>
                </button>
              );
            })}
            {stale.map((key) => (
              <button key={key} type="button" aria-pressed onClick={() => toggleCustom(key)} className={cn(toggleClass(true), "border-destructive")}>
                <span className="font-medium">{key}</span>
                <span className="block text-xs text-destructive">No longer a choice list or yes/no field. Click to remove</span>
              </button>
            ))}
          </div>
        )}
      </Field>
    </>
  );
}

/** Which filters are enabled on the Client Profiles page for this tenant. */
function RenterFilterSettings({ config, update, issue }: Pick<SectionProps, "config" | "update" | "issue">) {
  const filters = config.modules.renters.filters ?? RENTER_FILTERS;

  const toggleFilter = (filter: RenterFilter) =>
    update((d) => {
      const current = d.modules.renters.filters ?? [...RENTER_FILTERS];
      const next = current.includes(filter) ? current.filter((f) => f !== filter) : [...current, filter];
      d.modules.renters.filters = RENTER_FILTERS.filter((f) => next.includes(f));
    });

  return (
    <Field
      label="Client profile filters"
      htmlFor="renters-filters"
      hint="Choose which filter options appear on the Client Profiles page for this tenant."
      error={issue("modules.renters.filters")}
      className="sm:col-span-2"
    >
      <div id="renters-filters" role="group" className="grid gap-2 sm:grid-cols-3">
        {RENTER_FILTERS.map((filter) => {
          const on = filters.includes(filter);
          const { label, hint } = RENTER_FILTER_LABELS[filter];
          return (
            <button
              key={filter}
              type="button"
              aria-pressed={on}
              onClick={() => toggleFilter(filter)}
              className={cn(
                "rounded-md border px-3 py-2 text-left text-sm transition-colors",
                on ? "border-primary bg-primary/5" : "bg-background text-muted-foreground hover:bg-muted/50",
              )}
            >
              <span className="font-medium">{label}</span>
              <span className="block text-xs text-muted-foreground">{hint}</span>
            </button>
          );
        })}
      </div>
    </Field>
  );
}

/** Which supplier cost bases a tenant may use on third-party vehicles, and the one new vehicles start with. */
function SupplierCostSettings({ config, update, issue }: Pick<SectionProps, "config" | "update" | "issue">) {
  const bases = config.modules.vehicles.supplierCostBases ?? SUPPLIER_COST_BASES;
  const fallbackDefault = bases.includes("DAILY") ? "DAILY" : bases[0];
  const defaultBasis = config.modules.vehicles.supplierCostDefaultBasis ?? fallbackDefault;

  const toggleBasis = (basis: SupplierCostBasis) =>
    update((d) => {
      const current = d.modules.vehicles.supplierCostBases ?? [...SUPPLIER_COST_BASES];
      const next = current.includes(basis) ? current.filter((b) => b !== basis) : [...current, basis];
      if (next.length === 0) return; // at least one basis stays allowed
      // Keep the canonical order so the published config diff stays tidy.
      d.modules.vehicles.supplierCostBases = SUPPLIER_COST_BASES.filter((b) => next.includes(b));
      const currentDefault = d.modules.vehicles.supplierCostDefaultBasis ?? "DAILY";
      if (!next.includes(currentDefault)) d.modules.vehicles.supplierCostDefaultBasis = d.modules.vehicles.supplierCostBases[0];
    });

  return (
    <>
      <Field
        label="Supplier cost bases"
        htmlFor="vehicles-supplierCostBases"
        hint="How this tenant may record what they pay suppliers for third-party vehicles. At least one is required."
        error={issue("modules.vehicles.supplierCostBases")}
        className="sm:col-span-2"
      >
        <div id="vehicles-supplierCostBases" role="group" className="grid gap-2 sm:grid-cols-3">
          {SUPPLIER_COST_BASES.map((basis) => {
            const on = bases.includes(basis);
            const { label, hint } = SUPPLIER_COST_BASIS_LABELS[basis];
            return (
              <button
                key={basis}
                type="button"
                aria-pressed={on}
                disabled={on && bases.length === 1}
                onClick={() => toggleBasis(basis)}
                className={cn(
                  "rounded-md border px-3 py-2 text-left text-sm transition-colors disabled:cursor-not-allowed",
                  on ? "border-primary bg-primary/5" : "bg-background text-muted-foreground hover:bg-muted/50",
                )}
              >
                <span className="font-medium">{label}</span>
                <span className="block text-xs text-muted-foreground">{hint}</span>
              </button>
            );
          })}
        </div>
      </Field>
      <Field
        label="Default supplier cost basis"
        htmlFor="vehicles-supplierCostDefaultBasis"
        hint="Pre-selected when staff add a third-party vehicle."
        error={issue("modules.vehicles.supplierCostDefaultBasis")}
      >
        <Select
          value={defaultBasis}
          onValueChange={(v) => update((d) => { d.modules.vehicles.supplierCostDefaultBasis = v as SupplierCostBasis; })}
        >
          <SelectTrigger id="vehicles-supplierCostDefaultBasis" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {bases.map((basis) => (
              <SelectItem key={basis} value={basis}>
                {SUPPLIER_COST_BASIS_LABELS[basis].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
    </>
  );
}
