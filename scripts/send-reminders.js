// Emails the morning reminders. Runs from the private family-hub-backups repo
// (see scripts/reminders-workflow.yml) so addresses and run logs stay private.
import nodemailer from "nodemailer";
import { store } from "../src/store.js";
import { buildEmails } from "./reminder-digest.js";

const { MAIL_USER, MAIL_APP_PASSWORD, MAIL_TO_BRAD, MAIL_TO_MB } = process.env;
const force = process.env.FORCE_SEND === "true";

async function main() {
  if (!MAIL_USER || !MAIL_APP_PASSWORD) {
    console.log("::warning::Reminders not set up yet: add the MAIL_USER and MAIL_APP_PASSWORD secrets.");
    // A manual test should show as failed; the daily run shouldn't nag.
    process.exit(force ? 1 : 0);
  }
  // dump() rather than load(): load() hides read errors behind fallbacks, which
  // would look exactly like "nothing due".
  const data = await store.dump();
  if (!Object.keys(data).length) throw new Error("No Family Hub data found.");
  const emails = buildEmails(data, new Date(), { brad: MAIL_TO_BRAD || MAIL_USER, maryBeth: MAIL_TO_MB || MAIL_USER }, force);
  const transport = nodemailer.createTransport({ service: "gmail", auth: { user: MAIL_USER, pass: MAIL_APP_PASSWORD.replace(/\s/g, "") } });
  for (const { to, subject, text, html } of emails) {
    await transport.sendMail({ from: `"Family Hub" <${MAIL_USER}>`, to, subject, text, html });
  }
  console.log(`Sent ${emails.length} reminder email(s).`);
}

// Firestore keeps its connection open, so exit explicitly.
main().then(() => process.exit(0)).catch(err => {
  console.error("Reminders failed:", err.message);
  process.exit(1);
});
