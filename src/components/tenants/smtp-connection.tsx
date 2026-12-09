"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Field, SwitchField, TextField } from "@/components/config/field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { removeSmtpAction, setSmtpAction, testSmtpAction } from "@/lib/actions/integrations";
import type { ConfigIssue } from "@/lib/contract";
import { formatDateTime } from "@/lib/format";
import type { SmtpConnection as Connection } from "@/lib/platform-api/types";

/**
 * The tenant's own SMTP server, which emails booking invoices to renters
 * (documents.bookingInvoice.autoEmail in its config). The backend stores it
 * encrypted and never returns the password.
 */
export function SmtpConnection({ tenantId, connection, autoEmail }: { tenantId: string; connection: Connection; autoEmail: boolean }) {
  const router = useRouter();
  const connected = connection.connected ? connection : null;
  const [editing, setEditing] = useState(!connected);
  const [form, setForm] = useState({
    host: connected?.host ?? "",
    port: String(connected?.port ?? 587),
    secure: connected?.secure ?? false,
    username: connected?.username ?? "",
    password: "",
    fromName: connected?.fromName ?? "",
    fromEmail: connected?.fromEmail ?? "",
    replyTo: connected?.replyTo ?? "",
  });
  const [testTo, setTestTo] = useState("");
  const [issues, setIssues] = useState<ConfigIssue[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const issue = (path: string) => issues.find((i) => i.path === path)?.message;
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));

  if (!connection.available) {
    return (
      <Alert>
        <AlertDescription>Set TENANT_SECRETS_KEY on the backend to connect SMTP. Credentials are stored encrypted with it.</AlertDescription>
      </Alert>
    );
  }

  const save = () =>
    startTransition(async () => {
      const res = await setSmtpAction(tenantId, {
        host: form.host.trim(),
        port: Number(form.port) || 0,
        secure: form.secure,
        username: form.username.trim(),
        ...(form.password ? { password: form.password } : {}),
        fromName: form.fromName.trim(),
        fromEmail: form.fromEmail.trim(),
        replyTo: form.replyTo.trim() || null,
      });
      if (!res.ok) {
        setError(res.error);
        setIssues(res.issues ?? []);
        return;
      }
      setError(null);
      setIssues([]);
      set({ password: "" });
      setEditing(false);
      toast.success("SMTP connected");
      router.refresh();
    });

  const disconnect = () =>
    startTransition(async () => {
      if (!confirm("Disconnect SMTP? Booking invoices stop being emailed until it's connected again.")) return;
      const res = await removeSmtpAction(tenantId);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      toast.success("SMTP disconnected");
      setEditing(true);
      router.refresh();
    });

  const sendTest = () =>
    startTransition(async () => {
      const res = await testSmtpAction(tenantId, testTo.trim());
      if (!res.ok) {
        toast.error(res.error, { description: res.issues?.[0]?.message });
        return;
      }
      toast.success(`Test email sent to ${res.data.to}`);
    });

  return (
    <div className="space-y-4 text-sm">
      {autoEmail && !connected && (
        <Alert>
          <AlertDescription>Auto-email of booking invoices is on in this tenant&apos;s config, but nothing is sent until SMTP is connected.</AlertDescription>
        </Alert>
      )}

      {connected && !editing && (
        <dl className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Badge variant="secondary">Connected</Badge>
            <span className="text-muted-foreground">{autoEmail ? "Booking invoices are emailed" : "Auto-email is off in the config"}</span>
          </div>
          <p>
            <code className="font-mono text-xs">
              {connected.host}:{connected.port}
            </code>{" "}
            · {connected.secure ? "TLS" : "STARTTLS"}
            {connected.username ? ` · ${connected.username}` : ""}
          </p>
          <p>
            From {connected.fromName} &lt;{connected.fromEmail}&gt;
            {connected.replyTo ? ` · replies to ${connected.replyTo}` : ""}
          </p>
          {connected.updatedAt && (
            <p className="text-xs text-muted-foreground">
              Updated {formatDateTime(connected.updatedAt)}
              {connected.updatedBy ? ` by ${connected.updatedBy.name}` : ""}
            </p>
          )}
        </dl>
      )}

      {editing ? (
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-[1fr_100px]">
            <TextField id="smtp-host" label="SMTP host" mono placeholder="smtp.gmail.com" value={form.host} onChange={(host) => set({ host })} error={issue("host")} />
            <TextField id="smtp-port" label="Port" mono value={form.port} onChange={(port) => set({ port })} error={issue("port")} />
          </div>
          <SwitchField
            id="smtp-secure"
            label="TLS from the start"
            description="On for port 465. Off for port 587, which upgrades with STARTTLS."
            checked={form.secure}
            onCheckedChange={(secure) => set({ secure, port: secure && form.port === "587" ? "465" : !secure && form.port === "465" ? "587" : form.port })}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField id="smtp-username" label="Username" value={form.username} onChange={(username) => set({ username })} error={issue("username")} />
            <Field
              label="Password"
              htmlFor="smtp-password"
              hint={connected?.hasPassword ? "Leave empty to keep the current password." : "For Gmail or Google Workspace, an app password."}
              error={issue("password")}
            >
              <Input
                id="smtp-password"
                type="password"
                autoComplete="off"
                value={form.password}
                onChange={(e) => set({ password: e.target.value })}
                aria-invalid={Boolean(issue("password"))}
              />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField id="smtp-fromName" label="Sender name" placeholder="Shenaly Rent a Car" value={form.fromName} onChange={(fromName) => set({ fromName })} error={issue("fromName")} />
            <TextField
              id="smtp-fromEmail"
              label="Sender email"
              placeholder="bookings@example.com"
              hint="Must be an address the SMTP account may send as."
              value={form.fromEmail}
              onChange={(fromEmail) => set({ fromEmail })}
              error={issue("fromEmail")}
            />
          </div>
          <TextField
            id="smtp-replyTo"
            label="Reply-to (optional)"
            placeholder="help@example.com"
            hint="Where renters' replies go, if not the sender address."
            value={form.replyTo}
            onChange={(replyTo) => set({ replyTo })}
            error={issue("replyTo")}
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={pending}>
              {connected ? "Save" : "Connect SMTP"}
            </Button>
            {connected && (
              <Button type="button" variant="outline" disabled={pending} onClick={() => setEditing(false)}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              Edit
            </Button>
            <Button variant="outline" size="sm" disabled={pending} onClick={disconnect}>
              Disconnect
            </Button>
          </div>
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              sendTest();
            }}
          >
            <Input type="email" placeholder="you@example.com" className="h-8 w-64" value={testTo} onChange={(e) => setTestTo(e.target.value)} aria-label="Send a test email to" />
            <Button type="submit" size="sm" variant="secondary" disabled={pending || !testTo.trim()}>
              Send test email
            </Button>
          </form>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
