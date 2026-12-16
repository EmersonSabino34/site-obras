import "server-only";

import { getUser } from "@/lib/data/users";
import { site, siteUrl } from "@/lib/site";
import type { ContactInput } from "@/lib/validation";

/**
 * Email notifications to the business, sent through Resend (https://resend.com).
 *
 * - RESEND_API_KEY: without it nothing is sent (only a warning in the logs).
 * - NOTIFY_EMAIL: who receives the notifications (default: the site's email).
 * - NOTIFY_FROM: sender. Resend's test sender (the default) only delivers to
 *   the email the Resend account was created with; once henprotrust.pt is
 *   verified in Resend, use e.g. "HENPROTRUST <avisos@henprotrust.pt>".
 *
 * Never throws: returns whether the email was accepted for delivery.
 */
async function emailBusiness(message: { subject: string; text: string; html: string; replyTo?: string | null }): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn(`notify: RESEND_API_KEY não definida, email não enviado: ${message.subject}`);
    return false;
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.NOTIFY_FROM || `${site.name} <onboarding@resend.dev>`,
        to: [process.env.NOTIFY_EMAIL || site.email],
        // Header: one line only, whatever the visitor typed.
        subject: message.subject.replace(/\s+/g, " ").slice(0, 200),
        text: message.text,
        html: message.html,
        ...(message.replyTo ? { reply_to: message.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      const body = (await response.text()).slice(0, 500);
      console.error(`notify: o Resend respondeu ${response.status}: ${body}`);
    }
    return response.ok;
  } catch (error) {
    console.error("notify: falha ao enviar o email", error);
    return false;
  }
}

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

type Row = [label: string, value: string | null | undefined];

/** Text and HTML versions of a "new request" email. Empty rows are left out. */
function requestEmail(content: {
  title: string;
  intro: string;
  rows: Row[];
  description: string;
  link?: { label: string; url: string };
  footer?: string;
}) {
  const rows = content.rows.filter((row): row is [string, string] => Boolean(row[1]));

  const text = [
    content.title,
    content.intro,
    "",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    "",
    "Descrição do trabalho:",
    content.description,
    ...(content.link ? ["", `${content.link.label}: ${content.link.url}`] : []),
    ...(content.footer ? ["", content.footer] : []),
  ].join("\n");

  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#101b2b">
<p style="margin:0 0 4px"><strong>${escapeHtml(content.title)}</strong></p>
<p style="margin:0 0 20px">${escapeHtml(content.intro)}</p>
<table cellpadding="0" cellspacing="0" style="border-collapse:collapse">
${rows
  .map(
    ([label, value]) =>
      `<tr><td style="padding:4px 16px 4px 0;color:#64748b;vertical-align:top">${escapeHtml(label)}</td><td style="padding:4px 0">${escapeHtml(value)}</td></tr>`,
  )
  .join("\n")}
</table>
<p style="margin:20px 0 4px;color:#64748b">Descrição do trabalho</p>
<p style="margin:0 0 24px">${escapeHtml(content.description).replace(/\r?\n/g, "<br>")}</p>
${
  content.link
    ? `<p style="margin:0 0 24px"><a href="${escapeHtml(content.link.url)}" style="display:inline-block;background:#a9520a;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">${escapeHtml(content.link.label)}</a></p>`
    : ""
}
${content.footer ? `<p style="margin:0;color:#64748b;font-size:13px">${escapeHtml(content.footer)}</p>` : ""}
</div>`;

  return { text, html };
}

/** Tells the business that a client asked for a quote in the client area. */
export async function notifyNewRequest(
  requestId: number,
  clientId: number,
  request: { service: string; location: string | null; description: string },
) {
  try {
    const client = await getUser(clientId);
    const name = client?.name ?? "Cliente";

    await emailBusiness({
      subject: `Novo pedido de orçamento: ${name} · ${request.service}`,
      replyTo: client?.email,
      ...requestEmail({
        title: "Novo pedido de orçamento na área de cliente do site.",
        intro: "Prepare o orçamento com os valores e envie-o ao cliente.",
        rows: [
          ["Cliente", client?.company ? `${name} (${client.company})` : name],
          ["Email", client?.email],
          ["Telemóvel", client?.phone],
          ["Serviço", request.service],
          ["Localidade", request.location],
        ],
        description: request.description,
        link: { label: "Abrir o pedido na gestão", url: `${siteUrl}/admin/pedidos/${requestId}` },
        footer: "Pode responder a este email para escrever diretamente ao cliente.",
      }),
    });
  } catch (error) {
    console.error("notify: falha ao preparar o email do pedido", error);
  }
}

/**
 * Forwards a request made in the home page form (no account, not stored).
 * Returns whether it was sent, so the visitor can be told if it wasn't.
 */
export function notifyContact(contact: ContactInput, viaWhatsapp: boolean) {
  return emailBusiness({
    subject: `Novo contacto do site: ${contact.name}${contact.service ? ` · ${contact.service}` : ""}`,
    replyTo: contact.email,
    ...requestEmail({
      title: "Novo pedido de orçamento pelo formulário da página inicial.",
      intro: viaWhatsapp
        ? "A pessoa escolheu enviar pelo WhatsApp. Se a mensagem não chegou lá, contacte-a com os dados abaixo."
        : "A pessoa não tem conta no site. Contacte-a com os dados abaixo.",
      rows: [
        ["Nome", contact.name],
        ["Telefone", contact.phone],
        ["Email", contact.email],
        ["Tipo de cliente", contact.clientType],
        ["Serviço", contact.service],
        ["Localidade", contact.location],
      ],
      description: contact.message,
      footer: contact.email
        ? "Pode responder a este email para escrever diretamente à pessoa."
        : "A pessoa não indicou email: responda por telefone ou WhatsApp.",
    }),
  });
}
