"use client";

import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { RENTER_FILTERS, SUPPLIER_COST_BASES, type ModuleKey, type RenterFilter, type SupplierCostBasis, type TenantConfig } from "@/lib/contract";
import { cn } from "@/lib/utils";
import { Field, NumberField, SwitchField, TextField } from "../field";
import { LinesTextarea } from "../lines-textarea";
import type { SectionProps } from "../types";

type ReservationMode = TenantConfig["modules"]["rentals"]["reservationMode"];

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

export function ModulesSection(props: SectionProps) {
  const { config, update, issue, meta } = props;
  const labelOf = (key: ModuleKey) => meta.modules.find((m) => m.key === key)?.label ?? key;

  const toggle = (key: ModuleKey, enabled: boolean) =>
    update((d) => {
      d.modules[key].enabled = enabled;
      // Keep the config valid: an enabled tab module must be reachable from navigation.
      const mod = meta.modules.find((m) => m.key === key);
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

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Disabled modules disappear from the tenant app and their API routes return 404. Permissions tied to a disabled
        module are dropped from every role.
      </p>
      {meta.modules.map((mod) => {
        const key = mod.key;
        const enabled = config.modules[key].enabled;
        const error = issue(`modules.${key}.enabled`);
        return (
          <div key={key} className={cn("rounded-lg border p-4", !enabled && "bg-muted/30", error && "border-destructive/50")}>
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-0.5">
                <Label htmlFor={`module-${key}`} className="text-sm font-medium">
                  {mod.label}
                  {!mod.tab && <span className="ml-2 text-xs font-normal text-muted-foreground">(no tab)</span>}
                </Label>
                <p className="text-xs text-muted-foreground">{mod.description}</p>
                {mod.requires.length > 0 && (
                  <p className="text-xs text-muted-foreground">Requires {mod.requires.map(labelOf).join(", ")}</p>
                )}
                {error && <p className="text-xs text-destructive">{error}</p>}
              </div>
              <Switch id={`module-${key}`} checked={enabled} onCheckedChange={(checked) => toggle(key, checked)} />
            </div>
            {enabled && <ModuleSettings moduleKey={key} {...props} />}
          </div>
        );
      })}
    </div>
  );
}

function ModuleSettings({ moduleKey, config, update, issue, meta }: SectionProps & { moduleKey: ModuleKey }) {
  const m = config.modules;
  const wrap = (children: React.ReactNode) => <div className="mt-4 grid gap-4 border-t pt-4 sm:grid-cols-2">{children}</div>;

  switch (moduleKey) {
    case "vehicles":
      return wrap(
        <>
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
          <SwitchField
            id="vehicles-thirdPartyVehicles"
            label="Third-party vehicle tracking"
            description="Marks vehicles as owned or supplier-sourced, records what the tenant pays the supplier (daily, monthly or fixed), adds the supplier cost to those bookings and finance, and breaks profit into gross and net."
            checked={m.vehicles.thirdPartyVehicles ?? false}
            onCheckedChange={(v) => update((d) => { d.modules.vehicles.thirdPartyVehicles = v; })}
          />
          {m.vehicles.thirdPartyVehicles && <SupplierCostSettings config={config} update={update} issue={issue} />}
          <SwitchField
            id="vehicles-rateOnVehicle"
            label="Require daily rate on vehicle"
            description="Off: staff enter the rate when making a booking instead of storing it on the vehicle."
            checked={m.vehicles.rateOnVehicle ?? true}
            onCheckedChange={(v) => update((d) => { d.modules.vehicles.rateOnVehicle = v; })}
          />
        </>,
      );
    case "renters":
      return wrap(
        <>
          <SwitchField
            id="renters-search"
            label="Client search bar"
            description="Show a search box on the Client Profiles page to search by name, phone, ID, or email."
            checked={m.renters.search ?? true}
            onCheckedChange={(v) => update((d) => { d.modules.renters.search = v; })}
          />
          <RenterFilterSettings config={config} update={update} issue={issue} />
        </>,
      );
    case "rentals":
      return wrap(
        <>
          <Field
            label="Inspection photo points"
            htmlFor="rentals-inspectionPoints"
            hint="One per line, captured at pickup and drop."
            error={
              issue("modules.rentals.inspectionPoints") ??
              firstIssueUnder(issue, "modules.rentals.inspectionPoints", m.rentals.inspectionPoints.length)
            }
            className="sm:row-span-2"
          >
            <LinesTextarea
              id="rentals-inspectionPoints"
              rows={6}
              value={m.rentals.inspectionPoints}
              onChange={(v) => update((d) => { d.modules.rentals.inspectionPoints = v; })}
              invalid={!!issue("modules.rentals.inspectionPoints")}
            />
          </Field>
          <div className="space-y-4">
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
            <Field
              label="Reservation mode"
              htmlFor="rentals-reservationMode"
              hint="Specific plate keeps today’s flow. Make &amp; model lets staff hold a class and assign a registration later."
              error={issue("modules.rentals.reservationMode")}
            >
              <Select
                value={m.rentals.reservationMode ?? "specificVehicle"}
                onValueChange={(v) => update((d) => { d.modules.rentals.reservationMode = v as ReservationMode; })}
              >
                <SelectTrigger id="rentals-reservationMode" className="w-full">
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
          </div>
        </>,
      );
    case "costs":
      return wrap(
        <SwitchField
          id="costs-requireBillUpload"
          label="Require a bill upload"
          description="Cost entries need an attached invoice or receipt."
          checked={m.costs.requireBillUpload}
          onCheckedChange={(v) => update((d) => { d.modules.costs.requireBillUpload = v; })}
        />,
      );
    case "whatsappDigest":
      return wrap(
        <>
          <TextField
            id="whatsapp-cron"
            label="Schedule (cron)"
            mono
            hint={`Runs in ${config.locale.timezone}. 0 8 * * 1 = Mondays 08:00.`}
            value={m.whatsappDigest.cron}
            onChange={(v) => update((d) => { d.modules.whatsappDigest.cron = v; })}
            error={issue("modules.whatsappDigest.cron")}
          />
          <Field
            label="Recipients"
            htmlFor="whatsapp-recipients"
            hint="One number per line in international format. API credentials are stored as tenant secrets, not here."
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
        </>,
      );
    case "guestPortal":
      return wrap(
        <>
          <div className="space-y-2">
            <p className="text-sm font-medium">Who can self-register</p>
            {meta.residentTypes.map((type) => (
              <SwitchField
                key={type}
                id={`guestPortal-${type}`}
                label={type === "local" ? "Local residents" : "Tourists"}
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
            {issue("modules.guestPortal.residentTypes") && (
              <p className="text-xs text-destructive">{issue("modules.guestPortal.residentTypes")}</p>
            )}
          </div>
          <SwitchField
            id="guestPortal-requireDocumentUpload"
            label="Require document photos"
            description="Guests attach ID and licence scans when registering."
            checked={m.guestPortal.requireDocumentUpload}
            onCheckedChange={(v) => update((d) => { d.modules.guestPortal.requireDocumentUpload = v; })}
          />
        </>,
      );
    default:
      return null;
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
