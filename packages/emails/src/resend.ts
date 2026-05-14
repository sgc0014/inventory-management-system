import { Resend } from "resend";

if (!process.env.RESEND_API_KEY) {
  // Warn at startup; don't throw so tests/builds can import without a key.
  console.warn("[emails] RESEND_API_KEY is not set — email delivery will fail at runtime");
}

export const resend = new Resend(process.env.RESEND_API_KEY ?? "re_placeholder");

export const FROM_EMAIL = process.env.FROM_EMAIL ?? "IMS <noreply@yoursaas.com>";
