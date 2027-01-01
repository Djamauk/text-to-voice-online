import { betterAuth } from "better-auth";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import bcrypt from "bcryptjs";
import { pool } from "./db.js";

const SITE = process.env.BETTER_AUTH_URL ?? "https://www.text2voice.store";

// Verification and reset emails are only possible once an email key exists.
export const emailEnabled = Boolean(process.env.RESEND_API_KEY);

async function sendEmail(to: string, subject: string, text: string) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM ?? "Text2Voice <noreply@text2voice.store>", to, subject, text }),
  });
  if (!response.ok) throw new Error(`Email not sent: ${response.status}`);
}

export const auth = betterAuth({
  database: pool,
  baseURL: SITE,
  // Kept in the database, because serverless instances do not share memory.
  rateLimit: { storage: "database" },
  trustedOrigins: [SITE, ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : [])],
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
    requireEmailVerification: emailEnabled,
    password: {
      hash: hashPassword,
      // Accounts imported from the old database use bcrypt.
      verify: ({ hash, password }) =>
        hash.startsWith("$2") ? bcrypt.compare(password, hash) : verifyPassword({ hash, password }),
    },
    ...(emailEnabled && {
      sendResetPassword: async ({ user, url }) =>
        sendEmail(user.email, "Reset your Text2Voice password", `Open this link to choose a new password:\n\n${url}`),
    }),
  },
  ...(emailEnabled && {
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) =>
        sendEmail(user.email, "Confirm your email for Text2Voice", `Open this link to confirm your email:\n\n${url}`),
    },
  }),
});
