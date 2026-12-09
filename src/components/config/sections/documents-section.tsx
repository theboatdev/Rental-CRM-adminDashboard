"use client";

import { Download, FileText, Loader2, Mail } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { previewBookingInvoiceAction, previewReturnReceiptAction } from "@/lib/actions/config";
import type { ActionResult } from "@/lib/actions/result";
import type { BookingInvoiceSettings, ReturnReceiptSettings, TenantConfig } from "@/lib/contract";
import type { PdfFile } from "@/lib/platform-api/types";
import { cn } from "@/lib/utils";
import { Field, SwitchField, TextField } from "../field";
import { LinesTextarea } from "../lines-textarea";
import type { SectionProps } from "../types";

type PlaceholderText = "returnStatement" | "footer";

const INCLUDED: Array<{ key: keyof ReturnReceiptSettings & `show${string}`; label: string; description: string }> = [
  { key: "showInspections", label: "Inspections", description: "Pickup and return: when, by whom, the odometer, the checked points and notes." },
  { key: "showInspectionPhotos", label: "Inspection photos", description: "A photo per checked point on the invoice. Turn off to leave photos out (the inspections still list what was checked)." },
  { key: "showPayments", label: "Payments", description: "Each payment of the rental, for members who may see the ledger. Totals always show." },
  { key: "showCustomFields", label: "Rental details", description: "The rental's custom fields and notes." },
  { key: "showSignatures", label: "Signature lines", description: "For the renter and the business." },
];

/** Sample values for the placeholders, to show how a text reads. */
function sampleValues(config: TenantConfig): Record<string, string> {
  let returnDate: string;
  try {
    returnDate = new Intl.DateTimeFormat(config.locale.dateLocale, { day: "numeric", month: "short", year: "numeric" }).format(new Date());
  } catch {
    returnDate = new Date().toISOString().slice(0, 10);
  }
  return {
    businessName: config.branding.displayName || "Your business",
    renterName: "Sample Renter",
    vehicle: "Toyota Aqua",
    plateNumber: "CAB-4321",
    rentalCode: `${config.rules.codePrefixes.rental || "RNT"}-${new Date().getFullYear()}-0042`,
    returnDate,
    bookingCode: `${config.rules.codePrefixes.booking || "BK"}-${new Date().getFullYear()}-0043`,
    startDate: returnDate,
    endDate: returnDate,
    totalAmount: "LKR 70,000",
    amountDue: "LKR 55,000",
  };
}

const fill = (text: string, values: Record<string, string>) => text.replace(/\{([^{}\s]*)\}/g, (match, name: string) => values[name] ?? match);

export function DocumentsSection({ config, update, issue, meta }: SectionProps) {
  const receipt = config.documents.returnReceipt;
  const path = "documents.returnReceipt";
  const edit = (mutate: (settings: ReturnReceiptSettings) => void) => update((d) => mutate(d.documents.returnReceipt));
  const placeholders = meta.documentPlaceholders?.returnReceipt ?? [];
  const samples = sampleValues(config);

  // Placeholder chips insert into the text last focused, at the cursor.
  const refs = { returnStatement: useRef<HTMLTextAreaElement>(null), footer: useRef<HTMLTextAreaElement>(null) };
  const [target, setTarget] = useState<PlaceholderText>("returnStatement");
  const insert = (key: string) => {
    const element = refs[target].current;
    const text = receipt[target];
    const start = element?.selectionStart ?? text.length;
    const end = element?.selectionEnd ?? text.length;
    const token = `{${key}}`;
    edit((s) => { s[target] = text.slice(0, start) + token + text.slice(end); });
    requestAnimationFrame(() => {
      element?.focus();
      element?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Documents the tenant app issues as PDFs. They use the tenant&apos;s branding, locale and field labels from the other tabs.
      </p>

      <section className={cn("space-y-5 rounded-lg border p-4", !receipt.enabled && "bg-muted/30")}>
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-0.5">
            <Label htmlFor="receipt-enabled" className="flex items-center gap-2 text-sm font-medium">
              <FileText className="size-4" aria-hidden /> Return receipt
            </Label>
            <p className="text-xs text-muted-foreground">
              Once a rental is returned, staff can download it from the rental&apos;s details as a PDF bill for the renter, confirming the vehicle
              came back. It lists the charges, payments and inspections.
            </p>
            {issue(`${path}.enabled`) && <p className="text-xs text-destructive">{issue(`${path}.enabled`)}</p>}
          </div>
          <Switch id="receipt-enabled" checked={receipt.enabled} onCheckedChange={(on) => edit((s) => { s.enabled = on; })} />
        </div>

        {receipt.enabled && (
          <>
            <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
              <TextField
                id="receipt-title"
                label="Title"
                value={receipt.title}
                onChange={(v) => edit((s) => { s.title = v; })}
                error={issue(`${path}.title`)}
              />
              <Field label="Paper size" htmlFor="receipt-paper" error={issue(`${path}.paperSize`)}>
                <Select value={receipt.paperSize} onValueChange={(v) => edit((s) => { s.paperSize = v as ReturnReceiptSettings["paperSize"]; })}>
                  <SelectTrigger id="receipt-paper" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="A4">A4</SelectItem>
                    <SelectItem value="LETTER">US Letter</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <Field
              label="Business details"
              htmlFor="receipt-issuer"
              hint="Printed under the business name: address, registration or tax number. One per line, up to 6."
              error={issue(`${path}.issuerDetails`) ?? receipt.issuerDetails.map((_, i) => issue(`${path}.issuerDetails[${i}]`)).find(Boolean)}
            >
              <LinesTextarea
                id="receipt-issuer"
                rows={3}
                value={receipt.issuerDetails}
                placeholder={"No. 12, Galle Road, Colombo 03\nBusiness reg. PV 00123456"}
                invalid={!!issue(`${path}.issuerDetails`)}
                onChange={(lines) => edit((s) => { s.issuerDetails = lines; })}
              />
            </Field>

            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">
                The texts below can name the rental. Click a placeholder to add it where the cursor is in the{" "}
                {target === "footer" ? "footer" : "return statement"}.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {placeholders.map((placeholder) => (
                  <Button key={placeholder.key} size="sm" variant="outline" className="h-7 font-mono text-xs" title={placeholder.description} onClick={() => insert(placeholder.key)}>
                    {`{${placeholder.key}}`}
                  </Button>
                ))}
              </div>
            </div>

            {(["returnStatement", "footer"] as const).map((key) => {
              const error = issue(`${path}.${key}`);
              const text = receipt[key];
              return (
                <Field
                  key={key}
                  label={key === "returnStatement" ? "Return statement" : "Footer"}
                  htmlFor={`receipt-${key}`}
                  error={error}
                  hint={
                    text.trim() ? (
                      <>
                        <span className="font-medium">Reads:</span> {fill(text, samples)}
                      </>
                    ) : key === "footer" ? (
                      "Terms or a thank-you at the end. Leave empty for none."
                    ) : undefined
                  }
                >
                  <Textarea
                    ref={refs[key]}
                    id={`receipt-${key}`}
                    rows={key === "returnStatement" ? 3 : 2}
                    value={text}
                    aria-invalid={!!error}
                    onFocus={() => setTarget(key)}
                    onChange={(e) => edit((s) => { s[key] = e.target.value; })}
                  />
                </Field>
              );
            })}

            <section className="space-y-3">
              <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">What it includes</h4>
              <p className="text-xs text-muted-foreground">
                Always: the business, the return statement, the renter and vehicle, the dates and odometer, and the charges with what&apos;s left to
                pay.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                {INCLUDED.map(({ key, label, description }) => {
                  const needsInspections = key === "showInspectionPhotos" && !receipt.showInspections;
                  return (
                    <div key={key} className={cn(needsInspections && "opacity-60")}>
                      <SwitchField
                        id={`receipt-${key}`}
                        label={label}
                        description={needsInspections ? "Needs inspections on." : description}
                        checked={receipt[key] && !needsInspections}
                        disabled={needsInspections}
                        onCheckedChange={(on) => edit((s) => { s[key] = on; })}
                      />
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="space-y-3">
              <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Google review</h4>
              <p className="text-xs text-muted-foreground">
                Asks the renter for a review at the end of the receipt, with a link to this business&apos;s Google review page (clickable in the PDF).
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  id="receipt-googleReviewUrl"
                  label="Review link"
                  type="url"
                  placeholder="https://g.page/r/…/review"
                  hint="From Google Business Profile → Ask for reviews. Leave empty for no review link."
                  value={receipt.googleReviewUrl ?? ""}
                  onChange={(v) => edit((s) => { s.googleReviewUrl = v.trim() === "" ? null : v.trim(); })}
                  error={issue(`${path}.googleReviewUrl`)}
                />
                {receipt.googleReviewUrl && (
                  <TextField
                    id="receipt-googleReviewText"
                    label="Message above the link"
                    value={receipt.googleReviewText ?? DEFAULT_REVIEW_TEXT}
                    onChange={(v) => edit((s) => { s.googleReviewText = v; })}
                    error={issue(`${path}.googleReviewText`)}
                  />
                )}
              </div>
            </section>

            <DocumentPreview
              config={config}
              action={previewReturnReceiptAction}
              title="Return receipt preview"
              note="A sample rental with this draft: the tenant's codes, inspection points, payment methods and custom fields."
              dialogNote="A sample rental, with photos as grey placeholders. Real receipts use the rental's own data."
            />
          </>
        )}
      </section>

      <BookingInvoiceCard config={config} update={update} issue={issue} meta={meta} />
    </div>
  );
}

/** The backend's defaults (BOOKING_INVOICE_DEFAULTS), for configs published before the booking invoice existed. */
const DEFAULT_BOOKING_INVOICE: BookingInvoiceSettings = {
  autoEmail: false,
  title: "Booking invoice",
  issuerDetails: [],
  emailSubject: "Your booking {bookingCode} with {businessName}",
  emailBody:
    "Dear {renterName},\n\nThank you for booking with {businessName}. Your booking {bookingCode} for the {vehicle} runs from {startDate} to {endDate}.\n\nThe full booking amount is {totalAmount}, and {amountDue} is left to pay. Your invoice is attached.\n\nKind regards,\n{businessName}",
  footer: "Thank you for booking with {businessName}.",
  paperSize: "A4",
};

type InvoiceText = "emailSubject" | "emailBody" | "footer";
const INVOICE_TEXTS: Array<{ key: InvoiceText; label: string; rows: number; hint?: string }> = [
  { key: "emailSubject", label: "Email subject", rows: 1 },
  { key: "emailBody", label: "Email message", rows: 7, hint: "Plain text. The invoice is attached as a PDF." },
  { key: "footer", label: "PDF footer", rows: 2, hint: "Terms or a thank-you at the end of the PDF. Leave empty for none." },
];

/** documents.bookingInvoice: emailed to the renter as a PDF when staff place a booking. */
function BookingInvoiceCard({ config, update, issue, meta }: Pick<SectionProps, "config" | "update" | "issue" | "meta">) {
  const invoice = { ...DEFAULT_BOOKING_INVOICE, ...config.documents.bookingInvoice };
  const path = "documents.bookingInvoice";
  const edit = (mutate: (settings: BookingInvoiceSettings) => void) =>
    update((d) => {
      d.documents.bookingInvoice = { ...DEFAULT_BOOKING_INVOICE, ...d.documents.bookingInvoice };
      mutate(d.documents.bookingInvoice);
    });
  const placeholders = meta.documentPlaceholders?.bookingInvoice ?? [];
  const samples = sampleValues(config);

  const refs = { emailSubject: useRef<HTMLTextAreaElement>(null), emailBody: useRef<HTMLTextAreaElement>(null), footer: useRef<HTMLTextAreaElement>(null) };
  const [target, setTarget] = useState<InvoiceText>("emailBody");
  const insert = (key: string) => {
    const element = refs[target].current;
    const text = invoice[target];
    const start = element?.selectionStart ?? text.length;
    const end = element?.selectionEnd ?? text.length;
    const token = `{${key}}`;
    edit((s) => { s[target] = text.slice(0, start) + token + text.slice(end); });
    requestAnimationFrame(() => {
      element?.focus();
      element?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  return (
    <section className={cn("space-y-5 rounded-lg border p-4", !invoice.autoEmail && "bg-muted/30")}>
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-0.5">
          <Label htmlFor="invoice-autoEmail" className="flex items-center gap-2 text-sm font-medium">
            <Mail className="size-4" aria-hidden /> Booking invoice by email
          </Label>
          <p className="text-xs text-muted-foreground">
            When staff place a booking, the renter is emailed a PDF invoice with the full booking amount (rental and deposit) and what&apos;s left to
            pay after any advance. It never shows the vehicle number. It goes through the tenant&apos;s own SMTP server (set it on the tenant&apos;s
            page) and is skipped for renters without an email. Online portal bookings aren&apos;t emailed.
          </p>
          {issue(`${path}.autoEmail`) && <p className="text-xs text-destructive">{issue(`${path}.autoEmail`)}</p>}
        </div>
        <Switch id="invoice-autoEmail" checked={invoice.autoEmail} onCheckedChange={(on) => edit((s) => { s.autoEmail = on; })} />
      </div>

      {invoice.autoEmail && (
        <>
          <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
            <TextField id="invoice-title" label="PDF title" value={invoice.title} onChange={(v) => edit((s) => { s.title = v; })} error={issue(`${path}.title`)} />
            <Field label="Paper size" htmlFor="invoice-paper" error={issue(`${path}.paperSize`)}>
              <Select value={invoice.paperSize} onValueChange={(v) => edit((s) => { s.paperSize = v as BookingInvoiceSettings["paperSize"]; })}>
                <SelectTrigger id="invoice-paper" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="A4">A4</SelectItem>
                  <SelectItem value="LETTER">US Letter</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>

          <Field
            label="Business details"
            htmlFor="invoice-issuer"
            hint="Printed under the business name. One per line, up to 6."
            error={issue(`${path}.issuerDetails`) ?? invoice.issuerDetails.map((_, i) => issue(`${path}.issuerDetails[${i}]`)).find(Boolean)}
          >
            <LinesTextarea
              id="invoice-issuer"
              rows={3}
              value={invoice.issuerDetails}
              placeholder={"No. 12, Galle Road, Colombo 03\nBusiness reg. PV 00123456"}
              invalid={!!issue(`${path}.issuerDetails`)}
              onChange={(lines) => edit((s) => { s.issuerDetails = lines; })}
            />
          </Field>

          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              Click a placeholder to add it where the cursor is in the {INVOICE_TEXTS.find((t) => t.key === target)?.label.toLowerCase()}. There&apos;s
              no plate number placeholder on purpose.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {placeholders.map((placeholder) => (
                <Button key={placeholder.key} size="sm" variant="outline" className="h-7 font-mono text-xs" title={placeholder.description} onClick={() => insert(placeholder.key)}>
                  {`{${placeholder.key}}`}
                </Button>
              ))}
            </div>
          </div>

          {INVOICE_TEXTS.map(({ key, label, rows, hint }) => {
            const error = issue(`${path}.${key}`);
            const text = invoice[key];
            return (
              <Field
                key={key}
                label={label}
                htmlFor={`invoice-${key}`}
                error={error}
                hint={
                  text.trim() && key !== "emailBody" ? (
                    <>
                      <span className="font-medium">Reads:</span> {fill(text, samples)}
                    </>
                  ) : (
                    hint
                  )
                }
              >
                <Textarea
                  ref={refs[key]}
                  id={`invoice-${key}`}
                  rows={rows}
                  value={text}
                  aria-invalid={!!error}
                  onFocus={() => setTarget(key)}
                  onChange={(e) => edit((s) => { s[key] = e.target.value; })}
                />
              </Field>
            );
          })}

          <DocumentPreview
            config={{ ...config, documents: { ...config.documents, bookingInvoice: invoice } }}
            action={previewBookingInvoiceAction}
            title="Booking invoice preview"
            note="A sample booking with this draft, with a 30% advance paid."
            dialogNote="A sample booking. Real invoices use the booking's own data."
          />
        </>
      )}
    </section>
  );
}

/** The backend's default review request (RETURN_RECEIPT_DEFAULTS.googleReviewText). */
const DEFAULT_REVIEW_TEXT = "Enjoyed your rental? Please leave us a Google review.";

/** Renders a document of a sample rental with the draft config, and shows it in a dialog. */
function DocumentPreview({
  config,
  action,
  title,
  note,
  dialogNote,
}: {
  config: TenantConfig;
  action: (payload: { config: TenantConfig }) => Promise<ActionResult<PdfFile>>;
  title: string;
  note: string;
  dialogNote: string;
}) {
  const [pending, setPending] = useState(false);
  const [file, setFile] = useState<{ url: string; filename: string } | null>(null);
  useEffect(() => () => void (file && URL.revokeObjectURL(file.url)), [file]);

  const open = async () => {
    setPending(true);
    try {
      const res = await action({ config });
      if (!res.ok) {
        toast.error(res.error, { description: res.issues?.[0] ? `${res.issues[0].path}: ${res.issues[0].message}` : undefined });
        return;
      }
      const bytes = Uint8Array.from(atob(res.data.base64), (char) => char.charCodeAt(0));
      setFile({ url: URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })), filename: res.data.filename });
    } catch {
      toast.error("Couldn't make the preview. Try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3 border-t pt-4">
      <Button variant="outline" onClick={open} disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <FileText />} Preview PDF
      </Button>
      <p className="text-xs text-muted-foreground">
        {note}{" "}
        <Badge variant="secondary" className="ml-1">Not published yet</Badge>
      </p>

      <Dialog open={!!file} onOpenChange={(next) => !next && setFile(null)}>
        <DialogContent className="flex h-[90vh] flex-col gap-3 sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{dialogNote}</DialogDescription>
          </DialogHeader>
          {file && <iframe src={file.url} title={title} className="min-h-0 w-full flex-1 rounded-md border" />}
          <DialogFooter>
            {file && (
              <Button asChild variant="outline">
                <a href={file.url} download={file.filename}>
                  <Download /> Download
                </a>
              </Button>
            )}
            <Button onClick={() => setFile(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
