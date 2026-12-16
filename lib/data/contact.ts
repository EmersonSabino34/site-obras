import "server-only";

import { first, run } from "@/lib/db";

const HOUR = 60 * 60 * 1000;
const MAX_PER_SENDER_HOUR = 5;
// Below the email provider's daily allowance (100), so that abuse of the public
// form can never use up the notifications of the client area.
const MAX_PER_DAY = 60;

/** Registers one use of the home page form. Returns false when over the limit. */
export async function allowContactSend(sender: string) {
  const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
  await run("DELETE FROM contact_sends WHERE created_at < ?", [ago(24 * HOUR)]);
  const row = await first<{ total: number; recent: number }>(
    `SELECT COUNT(*) AS total,
            COALESCE(SUM(sender = ? AND created_at > ?), 0) AS recent
     FROM contact_sends`,
    [sender, ago(HOUR)],
  );
  if ((row?.total ?? 0) >= MAX_PER_DAY || (row?.recent ?? 0) >= MAX_PER_SENDER_HOUR) return false;
  await run("INSERT INTO contact_sends (sender) VALUES (?)", [sender]);
  return true;
}
