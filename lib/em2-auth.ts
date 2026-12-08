import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import { Pool } from "pg";
import { emailProvider, sendEmail } from "./email";
import { workspaceWelcomeEmail } from "./workspace-welcome";

const userTable = "em2_auth_user";
const sessionTable = "em2_auth_session";

export function accountsReady() {
  return !!(process.env.BETTER_AUTH_SECRET && process.env.BETTER_AUTH_URL &&
    (process.env.EM2_AUTH_DATABASE_URL || process.env.DATABASE_URL));
}

type LinkDelivery = (data: { user: { id: string; email: string }; url: string }) => Promise<void>;

export function manualAccountSetup() { return process.env.EM2_MANUAL_ACCOUNTS === "1"; }

function buildAuth(deliver?: LinkDelivery) {
  const secret = process.env.BETTER_AUTH_SECRET;
  const baseURL = process.env.BETTER_AUTH_URL;
  const connectionString = process.env.EM2_AUTH_DATABASE_URL || process.env.DATABASE_URL;
  if (!accountsReady() || !secret || secret.length < 32 || !baseURL || !connectionString)
    throw new Error("EM² accounts are not configured");
  const origin = new URL(baseURL);
  if (origin.origin !== baseURL || (origin.protocol !== "https:" && !["localhost","127.0.0.1"].includes(origin.hostname)))
    throw new Error("EM² accounts require a fixed HTTPS origin");
  if (process.env.VERCEL_ENV === "production" && origin.protocol !== "https:")
    throw new Error("Production accounts require HTTPS");
  const pool = new Pool({ connectionString, max: 3, connectionTimeoutMillis: 5000, idleTimeoutMillis: 5000 });
  const auth = betterAuth({
    appName: "EM²",
    secret,
    baseURL,
    trustedOrigins: [origin.origin],
    database: pool,
    logger: { level: "error" },
    user: { modelName: userTable },
    session: { modelName: sessionTable, expiresIn: 60 * 60 * 24 * 7 },
    account: { modelName: "em2_auth_account" },
    verification: { modelName: "em2_auth_verification", storeIdentifier: "hashed" },
    rateLimit: {
      enabled: true, storage: "database", modelName: "em2_auth_rate_limit",
      customRules: { "/sign-in/email": { window: 60, max: 8 }, "/request-password-reset": { window: 300, max: 4 } },
    },
    advanced: {
      useSecureCookies: origin.protocol === "https:",
      ipAddress: { ipAddressHeaders: ["x-vercel-forwarded-for"] },
      database: { generateId: "uuid" },
    },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      requireEmailVerification: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: 60 * 60,
      revokeSessionsOnPasswordReset: true,
      async sendResetPassword({ user, url }) {
        if (deliver) return deliver({ user, url });
        if (manualAccountSetup()) throw new Error("Contact your EM² account administrator for password help");

        const provider = emailProvider({ RESEND_API_KEY: process.env.RESEND_API_KEY, SMTP2GO_API_KEY: process.env.SMTP2GO_API_KEY });
        const sender = process.env.EMAIL_FROM;
        if (!provider || !sender) throw new Error("EM² account email is not configured");
        const firstPassword = !user.emailVerified;
        if (firstPassword && provider.name === "resend" && origin.protocol === "https:" &&
            user.email === process.env.WORKSPACE_OWNER_EMAIL?.trim().toLowerCase()) {
          const invite = workspaceWelcomeEmail({
            business: "Fork Goodness Baked", givenName: "Emma", email: user.email,
            setupUrl: url, approvedSetupOrigin: origin.origin,
          });
          await sendEmail({ provider, sender, to: [user.email], subject: invite.subject,
            html: invite.html, inlineImages: invite.inlineImages,
            text: invite.text + "\n\nThis link expires in one hour and can only be used once." });
          return;
        }
        await sendEmail({
          provider, sender, to: [user.email],
          subject: firstPassword ? "Set up your EM² account" : "Reset your EM² password",
          text: [
            firstPassword ? "Your EM² account is ready. Set a password to sign in to your workspace." : "Use the link below to choose a new password for your EM² account.",
            url, "This link expires in one hour and can only be used once. If you weren’t expecting this email, you can ignore it.",
            "© 2025–" + new Date().getUTCFullYear() + " IntAillium Ltd.",
          ].join("\n\n"),
        });
      },
      async onPasswordReset({ user }) {
        // This callback is only invoked after consumption of the inbox-only token.
        await pool.query('UPDATE em2_auth_user SET "emailVerified" = true, "updatedAt" = now() WHERE id = $1 AND NOT "emailVerified"', [user.id]);
      },
    },
    plugins: [admin()],
  });
  return { auth, pool };
}
let instance: ReturnType<typeof buildAuth> | undefined;
export function em2Accounts() {
  return instance ??= buildAuth();
}

// Operator-only helper: the public route always uses the ordinary instance.
export async function issueInitialSetupLink(email: string) {
  const target = await accountMetadata(email);
  if (!target || target.emailVerified || target.banned) throw Error("Account is not awaiting setup");
  // In manual mode a pending user has only password setup tokens. Replace any prior issue.
  await em2Accounts().pool.query("DELETE FROM em2_auth_verification WHERE value = $1", [target.id]);
  let link: string | undefined;
  const normalised = email.trim().toLowerCase();
  const { auth, pool } = buildAuth(async ({ user, url }) => {
    if (user.id !== target.id || user.email !== normalised) throw Error("Unexpected setup recipient");
    const parsed = new URL(url);
    if (parsed.origin !== process.env.BETTER_AUTH_URL || !parsed.pathname.startsWith("/api/auth/reset-password/"))
      throw Error("Unexpected setup link origin");
    link = parsed.href;
  });
  try {
    await auth.api.requestPasswordReset({ body: { email: normalised, redirectTo: "/reset-password" } });
    if (!link) throw Error("No setup link issued");
    return link;
  } finally { await pool.end(); }
}

export function publicAccountEndpoint(method: string, path: string) {
  if (method === "GET") return /^reset-password\/[a-zA-Z0-9_-]{20,128}$/.test(path);
  if (manualAccountSetup() && path === "request-password-reset") return false;
  return method === "POST" && [
    "sign-in/email", "sign-out", "request-password-reset", "reset-password",
  ].includes(path);
}

export async function accountMetadata(email: string) {
  const { pool } = em2Accounts();
  const { rows } = await pool.query<{
    id: string; emailVerified: boolean; banned: boolean | null; last_sign_in: Date | null;
  }>(`SELECT u.id, u."emailVerified", u.banned,
      (SELECT MAX(s."createdAt") FROM ${sessionTable} s WHERE s."userId" = u.id) AS last_sign_in
      FROM ${userTable} u WHERE u.email = $1`, [email.trim().toLowerCase()]);
  return rows[0] ?? null;
}

export async function provisionAccount(email: string, name: string) {
  const normalised = email.trim().toLowerCase();
  if (await accountMetadata(normalised)) return "exists" as const;
  const { auth } = em2Accounts();
  await auth.api.createUser({ body: { email: normalised, name } });
  return "created" as const;
}

export async function sendSetupOrReset(email: string) {
  const { auth } = em2Accounts();
  await auth.api.requestPasswordReset({ body: { email: email.trim().toLowerCase(), redirectTo: "/reset-password" } });
}
export async function revokeAccountSessions(email: string) {
  const { pool } = em2Accounts();
  await pool.query(`DELETE FROM ${sessionTable} WHERE "userId" IN (SELECT id FROM ${userTable} WHERE email = $1)`, [email.trim().toLowerCase()]);
}
