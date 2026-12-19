/**
 * Types for what the backend's /api/platform returns. The backend owns the
 * config schema, templates and permissions (backend/src/platform) and
 * validates everything; these types only describe the shapes for the UI.
 * Keep them in step with backend/src/platform/config/schema.js.
 */

export type ModuleKey =
  | "dashboard"
  | "vehicles"
  | "renters"
  | "rentals"
  | "calendar"
  | "payments"
  | "costs"
  | "suppliers"
  | "fuelLogs"
  | "whatsappDigest"
  | "guestPortal";

export type ResidentType = "local" | "tourist";
/** How a third-party vehicle's supplier charges the tenant (per rented day, monthly lease, flat per booking). */
export type SupplierCostBasis = "DAILY" | "MONTHLY" | "FIXED";
export const SUPPLIER_COST_BASES: SupplierCostBasis[] = ["DAILY", "MONTHLY", "FIXED"];
/** Built-in filters of the tenant app's fleet tab, in their default order. */
export type VehicleFilter = "status" | "transmission" | "fuelType" | "ownership" | "make" | "documentAlerts";
export const VEHICLE_FILTERS: VehicleFilter[] = ["status", "transmission", "fuelType", "ownership", "make", "documentAlerts"];
/** Filters of the tenant app's Renters (client profiles) page, in their default order. */
export type RenterFilter =
  | "nationality"
  | "active"
  | "inactive"
  | "currentlyHired"
  | "repeatClients"
  | "outstandingBalance"
  | "depositHeld";
export const RENTER_FILTERS: RenterFilter[] = [
  "nationality",
  "active",
  "inactive",
  "currentlyHired",
  "repeatClients",
  "outstandingBalance",
  "depositHeld",
];
export type TenantStatus = "provisioning" | "active" | "suspended" | "archived";

interface Toggle {
  enabled: boolean;
}

export interface ListItem {
  key: string;
  label: string;
  active: boolean;
}

export interface DocumentType extends ListItem {
  requiredFor: ResidentType[];
}

/** One vehicle compliance document type configured for this tenant (e.g. insurance, revenue licence). */
export interface VehicleDocumentType extends ListItem {
  /** Days before expiry to show a document_expiry alert. */
  alertDaysBefore: number;
}

export type FieldSection = "vehicles" | "renters" | "rentals" | "payments" | "costs";
export type CustomFieldType = "text" | "longText" | "number" | "date" | "boolean" | "select" | "file";
/** What a file field takes: `images` (stored as JPEGs at most 2000 px), or `documents` (images or PDF). */
export type FileFieldAccept = "images" | "documents";

interface CustomFieldBase {
  /** camelCase; records store values under it. */
  key: string;
  label: string;
  /** Needed when a record is created; a required yes/no field must be ticked. */
  required: boolean;
  /** Inactive fields are hidden; records keep their values. */
  active: boolean;
  showInList: boolean;
  helpText: string;
}

/** A built-in field's settings. Core fields are always on, required and in lists. */
export interface BuiltInFieldSettings {
  label: string;
  helpText: string;
  active: boolean;
  required: boolean;
  showInList: boolean;
}

export type CustomField = CustomFieldBase &
  (
    | { type: "text" | "longText"; maxLength: number }
    | { type: "number"; min: number | null; max: number | null }
    | { type: "date" | "boolean" }
    | { type: "select"; options: ListItem[] }
    | { type: "file"; accept: FileFieldAccept }
  );

export interface TenantConfig {
  schemaVersion: number;
  branding: {
    displayName: string;
    shortName: string;
    tagline: string;
    logoUrl: string | null;
    primaryColor: string;
    supportEmail: string | null;
    supportPhone: string | null;
    whatsappNumber: string | null;
  };
  locale: {
    country: string;
    currency: string;
    secondaryCurrency: string | null;
    timezone: string;
    dateLocale: string;
    distanceUnit: "km" | "mi";
  };
  modules: {
    dashboard: Toggle;
    vehicles: Toggle & {
      serviceIntervalKm: number;
      thirdPartyVehicles: boolean;
      /** Supplier cost bases staff may pick on third-party vehicles. Absent on older configs (= all). */
      supplierCostBases?: SupplierCostBasis[];
      /** Pre-selected basis on new third-party vehicles; must be in supplierCostBases. */
      supplierCostDefaultBasis?: SupplierCostBasis;
      rateOnVehicle: boolean;
      /** The fleet tab's filters. Absent on older configs (= every built-in filter, no custom ones). */
      filters?: { builtIn: VehicleFilter[]; customFields: string[] };
    };
    renters: Toggle & {
      /** When on (default): staff can search client profiles. Absent on older configs (= true). */
      search?: boolean;
      /** Which filters are shown on the Renters page. Absent on older configs (= all). */
      filters?: RenterFilter[];
    };
    rentals: Toggle & {
      inspectionPoints: string[];
      requirePickupInspection: boolean;
      requireDropInspection: boolean;
      /** specificVehicle = plate required; vehicleClass = make/model hold; both = staff choose. */
      reservationMode: "specificVehicle" | "vehicleClass" | "both";
      /** When on, roles without financials:view don't see booking/vehicle rates, totals or deposits. */
      hideBookingPricingWithoutFinancials: boolean;
      /** How extensions and late returns are charged. Absent on older configs (= customRate). */
      extraDaysPricing?: "customRate" | "dailyRatePlusLateFee";
      /** dailyRatePlusLateFee: the late fee pre-filled on a late return; 0 = none. */
      defaultLateFee?: number;
    };
    calendar: Toggle;
    payments: Toggle;
    costs: Toggle & { requireBillUpload: boolean };
    suppliers: Toggle;
    fuelLogs: Toggle;
    whatsappDigest: Toggle & { cron: string; recipients: string[] };
    guestPortal: Toggle & { residentTypes: ResidentType[]; requireDocumentUpload: boolean };
  };
  navigation: Array<{ module: ModuleKey; label: string }>;
  lists: {
    documentTypes: DocumentType[];
    paymentMethods: ListItem[];
    costCategories: ListItem[];
    /** Vehicle compliance document types (insurance, revenue licence, etc.). Absent on older published configs until republished. */
    vehicleDocumentTypes?: VehicleDocumentType[];
  };
  rules: {
    defaultDepositAmount: number;
    minRentalDays: number;
    touristPermitDocumentKeys: string[];
    codePrefixes: { rental: string; booking: string; receipt: string; advance: string; renter: string; supplier: string; supplierPayment?: string };
  };
  fields: Record<FieldSection, { builtIn: Record<string, BuiltInFieldSettings>; custom: CustomField[] }>;
  /** The PDFs the tenant app issues. */
  /** `bookingInvoice` is absent on configs published before it existed (= its defaults). */
  documents: { returnReceipt: ReturnReceiptSettings; bookingInvoice?: BookingInvoiceSettings };
  limits: { maxVehicles: number; maxUsers: number; storageGb: number };
}

/** `documents.returnReceipt`: the PDF bill a completed rental downloads as, confirming the return. */
export interface ReturnReceiptSettings {
  enabled: boolean;
  title: string;
  /** Lines under the business name: address, registration or tax number. */
  issuerDetails: string[];
  /** May use the placeholders in `PlatformMeta.documentPlaceholders.returnReceipt`. */
  returnStatement: string;
  showInspections: boolean;
  showInspectionPhotos: boolean;
  showPayments: boolean;
  showCustomFields: boolean;
  showSignatures: boolean;
  footer: string;
  /** The business's Google review page, linked at the end of the receipt. Null = none. Absent on older configs. */
  googleReviewUrl?: string | null;
  /** The request printed above the review link. Absent on older configs (= the default). */
  googleReviewText?: string;
  paperSize: "A4" | "LETTER";
}

/**
 * `documents.bookingInvoice`: the PDF a new booking is emailed to the renter as,
 * with the full booking amount and what's left to pay (never the plate).
 */
export interface BookingInvoiceSettings {
  /** Email it when staff place a booking. Needs the renter's email and the tenant's SMTP connection. */
  autoEmail: boolean;
  title: string;
  issuerDetails: string[];
  /** These three may use the placeholders in `PlatformMeta.documentPlaceholders.bookingInvoice`. */
  emailSubject: string;
  emailBody: string;
  footer: string;
  paperSize: "A4" | "LETTER";
}

/** A built-in field as the backend defines it (backend/src/platform/config/fields.js). */
export interface BuiltInFieldMeta {
  key: string;
  /** The default label. */
  label: string;
  type: "text" | "longText" | "number" | "money" | "distance" | "date" | "select" | "contact" | "documents" | "reference" | "photo";
  core?: boolean;
  required?: boolean;
  showInList?: boolean;
  secondaryCurrencyOnly?: boolean;
  thirdPartyVehiclesOnly?: boolean;
  /** Only used when modules.vehicles.rateOnVehicle is on. */
  rateOnVehicleOnly?: boolean;
  /** What happens when the field is off. */
  note?: string;
}

export interface ModuleMeta {
  key: ModuleKey;
  label: string;
  description: string;
  tab: boolean;
  requires: ModuleKey[];
}

export interface ConfigTemplate {
  key: string;
  label: string;
  description: string;
  config: TenantConfig;
}

export interface PermissionMeta {
  key: string;
  group: string;
  label: string;
  module: ModuleKey | null;
}

export interface SystemRole {
  key: string;
  name: string;
  description: string;
  permissions: string[];
  system: boolean;
}

/** GET /api/platform/meta: the config contract and permission catalog. */
export interface PlatformMeta {
  configSchemaVersion: number;
  configJsonSchema: Record<string, unknown>;
  modules: ModuleMeta[];
  residentTypes: ResidentType[];
  builtInFields: Record<FieldSection, BuiltInFieldMeta[]>;
  templates: ConfigTemplate[];
  tenantStatuses: TenantStatus[];
  tenantStatusTransitions: Record<TenantStatus, TenantStatus[]>;
  provisioningSteps: Array<{ key: string; label: string }>;
  permissions: PermissionMeta[];
  systemRoles: SystemRole[];
  /** The `{placeholders}` each document's texts can use. */
  documentPlaceholders: { returnReceipt: Array<{ key: string; description: string }>; bookingInvoice?: Array<{ key: string; description: string }> };
}

export interface ConfigIssue {
  /** Dotted path such as `modules.rentals.inspectionPoints[2]`; empty for the whole document. */
  path: string;
  message: string;
}

export interface ConfigChange {
  path: string;
  kind: "added" | "removed" | "changed";
  before?: unknown;
  after?: unknown;
}

/** Result of POST /api/platform/tenants/:id/config/validate. */
export interface ConfigValidation {
  valid: boolean;
  issues: ConfigIssue[];
  /** The normalized config (defaults applied); present when valid. */
  config?: TenantConfig;
  changes: ConfigChange[];
  removedListKeys: Array<{ list: string; key: string }>;
  /** Custom field changes that affect values records already hold. */
  customFieldChanges: CustomFieldChange[];
}

export type CustomFieldChange = { section: FieldSection; key: string } & (
  | { kind: "removed" }
  | { kind: "typeChanged"; before: CustomFieldType; after: CustomFieldType }
  | { kind: "optionRemoved"; option: string }
);

export interface CreateTenantInput {
  name: string;
  slug: string;
  template: string;
  adminEmail: string;
  adminName?: string;
  limits: { maxVehicles: number; maxUsers: number; storageGb: number };
}
