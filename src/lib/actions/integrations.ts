"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/dal";
import { platformApi, type SmtpConnection, type SmtpConnectionInput, type WhatsAppConnection, type WhatsAppConnectionInput } from "@/lib/platform-api";
import { toActionError, type ActionResult } from "./result";

/**
 * A tenant's WhatsApp connection, which sends its digest. The backend
 * encrypts it and never returns the access token; field issues come back in
 * `issues` with paths like `phoneNumberId`.
 */

async function run<T>(tenantId: string, call: () => Promise<T>): Promise<ActionResult<T>> {
  await requireSuperAdmin();
  try {
    const data = await call();
    revalidatePath(`/tenants/${tenantId}`);
    return { ok: true, data } as ActionResult<T>;
  } catch (error) {
    return toActionError(error);
  }
}

export async function setWhatsAppAction(tenantId: string, input: WhatsAppConnectionInput) {
  return run<WhatsAppConnection>(tenantId, () => platformApi().setWhatsAppConnection(tenantId, input));
}

export async function removeWhatsAppAction(tenantId: string) {
  return run<WhatsAppConnection>(tenantId, () => platformApi().removeWhatsAppConnection(tenantId));
}

/** The tenant's own SMTP server, which emails booking invoices. The password is never returned. */
export async function setSmtpAction(tenantId: string, input: SmtpConnectionInput) {
  return run<SmtpConnection>(tenantId, () => platformApi().setSmtpConnection(tenantId, input));
}

export async function removeSmtpAction(tenantId: string) {
  return run<SmtpConnection>(tenantId, () => platformApi().removeSmtpConnection(tenantId));
}

export async function testSmtpAction(tenantId: string, to: string) {
  return run(tenantId, () => platformApi().testSmtpConnection(tenantId, to));
}
