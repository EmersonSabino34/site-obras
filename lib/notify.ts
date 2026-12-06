import "server-only";

import { getUser } from "@/lib/data/users";
import { site, siteUrl } from "@/lib/site";

/**
 * Email notifications to the business, sent through Resend (https://resend.com).
 *
 * - RESEND_API_KEY: without it nothing is sent (only a warning in the logs).
 * - NOTIFY_EMAIL: who receives the notifications (default: the site's email).
 * - NOTIFY_FROM: sender. Resend's test sender (the default) only delivers to
 *   the email the Resend account was created with; once henprotrust.pt is
 *   verified in Resend, use e.g. "HENPROTRUST <avisos@henprotrust.pt>".
 *
 * Never throws: a failed email must not stop what the client was doing.
 */
async function emailBusiness(message: { subject: string; text: string; html: string; replyTo?: string }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn(`notify: RESEND_API_KEY não definida, email não enviado: ${message.subject}`);
    return;
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.NOTIFY_FROM || `${site.name} <onboarding@resend.dev>`,
        to: [process.env.NOTIFY_EMAIL || site.email],
        subject: message.subject,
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
  } catch (error) {
    console.error("notify: falha ao enviar o email", error);
  }
}

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/** Tells the business that a client asked for a quote in the client area. */
export async function notifyNewRequest(
  requestId: number,
  clientId: number,
  request: { service: string; location: string | null; description: string },
) {
  try {
    const client = await getUser(clientId);
    const name = client?.name ?? "Cliente";
    const link = `${siteUrl}/admin/pedidos/${requestId}`;

    const rows: [string, string | null | undefined][] = [
      ["Cliente", client?.company ? `${name} (${client.company})` : name],
      ["Email", client?.email],
      ["Telemóvel", client?.phone],
      ["Serviço", request.service],
      ["Localidade", request.location],
    ];
    const filled = rows.filter((row): row is [string, string] => Boolean(row[1]));

    const text = [
      "Novo pedido de orçamento na área de cliente do site.",
      "Prepare o orçamento com os valores e envie-o ao cliente.",
      "",
      ...filled.map(([label, value]) => `${label}: ${value}`),
      "",
      "Descrição do trabalho:",
      request.description,
      "",
      `Abrir o pedido: ${link}`,
    ].join("\n");

    const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#101b2b">
<p style="margin:0 0 4px"><strong>Novo pedido de orçamento</strong> na área de cliente do site.</p>
<p style="margin:0 0 20px">Prepare o orçamento com os valores e envie-o ao cliente.</p>
<table cellpadding="0" cellspacing="0" style="border-collapse:collapse">
${filled
  .map(
    ([label, value]) =>
      `<tr><td style="padding:4px 16px 4px 0;color:#64748b;vertical-align:top">${label}</td><td style="padding:4px 0">${escapeHtml(value)}</td></tr>`,
  )
  .join("\n")}
</table>
<p style="margin:20px 0 4px;color:#64748b">Descrição do trabalho</p>
<p style="margin:0 0 24px">${escapeHtml(request.description).replace(/\r?\n/g, "<br>")}</p>
<p style="margin:0 0 24px"><a href="${link}" style="display:inline-block;background:#a9520a;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Abrir o pedido na gestão</a></p>
<p style="margin:0;color:#64748b;font-size:13px">Pode responder a este email para escrever diretamente ao cliente.</p>
</div>`;

    await emailBusiness({
      subject: `Novo pedido de orçamento: ${name} · ${request.service}`,
      text,
      html,
      replyTo: client?.email,
    });
  } catch (error) {
    console.error("notify: falha ao preparar o email do pedido", error);
  }
}
