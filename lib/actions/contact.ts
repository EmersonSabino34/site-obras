"use server";

import { createHmac } from "node:crypto";

import { headers } from "next/headers";

import { allowContactSend } from "@/lib/data/contact";
import { getDictionary } from "@/lib/i18n";
import { hasLocale } from "@/lib/locales";
import { notifyContact } from "@/lib/notify";
import { contactSchema, fieldErrors, type FormState } from "@/lib/validation";

/** Pseudonymous id of the visitor, so the IP address itself is never stored. */
async function senderId() {
  const list = await headers();
  const ip = list.get("x-real-ip") ?? list.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  return createHmac("sha256", process.env.RESEND_API_KEY || "local").update(ip).digest("hex");
}

/** Home page form: emails the request to the business, no account needed. */
export async function sendContactAction(formData: FormData): Promise<FormState> {
  const value = String(formData.get("lang") ?? "");
  const dict = getDictionary(hasLocale(value) ? value : "pt");

  // Hidden field that people never see: only bots fill it in.
  if (formData.get("website")) return { ok: true };

  const parsed = contactSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { errors: fieldErrors(parsed.error, dict.account.errors) };

  try {
    if (!(await allowContactSend(await senderId()))) return { message: dict.form.tooMany };
    if (await notifyContact(parsed.data, formData.get("channel") === "whatsapp")) return { ok: true };
  } catch (error) {
    console.error("contact: falha ao enviar o pedido", error);
  }
  return { message: dict.form.sendError };
}
