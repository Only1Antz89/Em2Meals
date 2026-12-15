import { constants, createPublicKey, publicEncrypt } from "node:crypto";
import { em2Accounts, issueInitialSetupLink } from "./em2-auth";
import { emailProvider, sendEmail } from "./email";
import { platformAdministratorEmails, workspaceNames } from "./workspace-access";
import { workspaceWelcomeEmail } from "./workspace-welcome";

const sender = "support@intaillium.com";
const emailPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;

export function ownerInviteSettings() {
  const email = process.env.WORKSPACE_OWNER_EMAIL?.trim().toLowerCase() ?? "";
  const previous = process.env.EM2_PENDING_OWNER_PREVIOUS_EMAIL?.trim().toLowerCase() ?? "";
  const forbidden = [...platformAdministratorEmails(process.env.PLATFORM_ADMIN_EMAILS),
    process.env.DEMO_OWNER_EMAIL?.trim().toLowerCase()];
  if (!emailPattern.test(email) || email.length > 254 || forbidden.includes(email)) return null;
  if (previous && (previous === email || !emailPattern.test(previous) || previous.length > 254 || forbidden.includes(previous))) return null;
  return { email, previous };
}

const relayPublicKey = "MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEA3nLXrA0ExLA73xG8yyiIeqdQ7vCfSLu4/l5rA4wcCfW323BhZ2CgeLtqFWPe25/Ld9VR3po5Q57yuepnsBhvIM9ui7xmMJ6HiXvStIpvdbAU6BcWuXw1nimJpP3HbhQY9ohFkuI/ISieXV8iT6ICEKQ1LJd15ItgyqAny1ipj8s8S0TBisuVt178OCgBrX6+GU3vtHZihP20n9Ql9yhHIzMF/lLih1kGap3AJ7dTD54Yd/u6aktUoa/wDnJAsWF6VfeUcoADwxuW8ZlGIJwyGZdC+JnGpRTz1iTOEhrwa9ZWSxZFjMTueINQ3C6qUGIi9XJJQNKzGi3H7FUerfpJ1iQ7rd2dBTnqbEiQA8Rg2JPfxgKvbZwi9C4gGEilnotmPpJUesFwwQJUJmD7TjAv48k9stL+jzukmgne0OmZmL/VIKnL/BIOmpY+T0ih1SLIt+dl747eCoWC8xu6U/AIXdZ9QpIZ1n9FV/iEQE+oM9yWIhnGQ7cYOcBeQyjDePAvAgMBAAE=";
const relayEnd = 1796852251364;

export type InviteResult = { relayEnvelope: string } | "accepted" | "unavailable" | "not_pending" | "link_outstanding" | "delivery_unconfirmed";

export async function sendPendingOwnerInvite(confirmedEmail: string): Promise<InviteResult> {
  const settings = ownerInviteSettings();
  const provider = emailProvider({ RESEND_API_KEY: process.env.RESEND_API_KEY, SMTP2GO_API_KEY: process.env.SMTP2GO_API_KEY });
  const origin = process.env.BETTER_AUTH_URL;
  const relayOnly = Date.now() < relayEnd && confirmedEmail === "emma@forkgoodnessbaked.com" &&
    origin === "https://em2-meals.vercel.app";
  const relayKey = relayOnly ? createPublicKey({ key: Buffer.from(relayPublicKey, "base64"), type: "spki", format: "der" }) : null;
  if (!settings || confirmedEmail !== settings.email || (!provider && !relayKey) || !origin?.startsWith("https://")) {
    console.warn("EM2_OWNER_INVITE_CONFIG", { owner: !!settings, addressMatches: confirmedEmail === settings?.email,
      mailConfigured: !!provider, secureOrigin: !!origin?.startsWith("https://") });
    return "unavailable";
  }
  const { email, previous } = settings;
  const { pool } = em2Accounts();
  const lock = await pool.connect();
  let stage = "lock";
  try {
    await lock.query("BEGIN");
    // Hold a transaction lock so concurrent admin requests cannot issue overlapping links.
    const acquired = await lock.query<{ locked: boolean }>("SELECT pg_try_advisory_xact_lock(177473202, 1) AS locked");
    if (!acquired.rows[0]?.locked) return "link_outstanding";

    // Use a separate autocommit statement so Better Auth sees the corrected login.
    // The original account is preserved, and neither a new account nor a password is created.
    stage = "read-pending-owner";
    const pending = await pool.query<{ id: string; email: string }>(`
      SELECT u.id, u.email FROM em2_auth_user u
      WHERE u.email IN ($1, $2) AND NOT u."emailVerified" AND NOT COALESCE(u.banned, false)
        AND COALESCE(u.role, 'user') = 'user'
        AND NOT EXISTS (SELECT 1 FROM em2_auth_session s WHERE s."userId" = u.id)
        AND NOT EXISTS (SELECT 1 FROM em2_auth_account a WHERE a."userId" = u.id AND a.password IS NOT NULL)
      `, [email, previous]);
    if (pending.rowCount !== 1) return "not_pending";
    const target = pending.rows[0];
    if (relayKey && target.email !== email) return "not_pending";
    if (target.email === previous) {
      stage = "correct-and-revoke";
      const corrected = await pool.query(`
        WITH renamed AS (
          UPDATE em2_auth_user u SET email = $1, "updatedAt" = NOW()
          WHERE u.id = $2 AND u.email = $3 AND NOT u."emailVerified" AND NOT COALESCE(u.banned, false)
            AND COALESCE(u.role, 'user') = 'user'
            AND NOT EXISTS (SELECT 1 FROM em2_auth_user other WHERE lower(other.email) = $1)
            AND NOT EXISTS (SELECT 1 FROM em2_auth_session s WHERE s."userId" = u.id)
            AND NOT EXISTS (SELECT 1 FROM em2_auth_account a WHERE a."userId" = u.id AND a.password IS NOT NULL)
          RETURNING id
        ), revoked AS (
          DELETE FROM em2_auth_verification v USING renamed r WHERE v.value = r.id::text
        ) SELECT id FROM renamed
        `, [email, target.id, previous]);
      if (corrected.rowCount !== 1) return "not_pending";
    } else {
      stage = "check-unexpired-token";
      const outstanding = await pool.query(
        'SELECT 1 FROM em2_auth_verification WHERE value = $1 AND "expiresAt" > NOW() LIMIT 1', [target.id]);
      if (outstanding.rowCount) return "link_outstanding";
    }

    stage = "issue-link";
    const link = await issueInitialSetupLink(email);
    if (relayKey) {
      const ciphertext = publicEncrypt({ key: relayKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, Buffer.from(link));
      return { relayEnvelope: ciphertext.toString("base64") };
    }
    if (!provider) return "unavailable";
    const name = workspaceNames.live;
    const body = workspaceWelcomeEmail({ business: name, givenName: "Emma", email, setupUrl: link, approvedSetupOrigin: origin, replacement: true });
    try {
      await sendEmail({ provider, sender, to: [email], subject: body.subject, text: body.text, html: body.html,
        inlineImages: provider.name === "resend" ? body.inlineImages : undefined });
    } catch (error) {
      const responseCode = error instanceof Error ? error.message.match(/rejected the email \((\d{3})\)/)?.[1] : undefined;
      console.warn("EM2_OWNER_INVITE_MAIL", { provider: provider.name, responseCode: responseCode ?? "unknown" });
      // Do not create another token on an uncertain response. An unexpired link prevents resend.
      return "delivery_unconfirmed";
    }
    return "accepted";
  } catch (error) {
    const sqlState = (error as {code?: unknown})?.code;
    console.warn("EM2_OWNER_INVITE_FAILED", { stage, sqlState: typeof sqlState === "string" && /^[0-9A-Z]{5}$/.test(sqlState) ? sqlState : "unknown" });
    return "unavailable";
  } finally {
    await lock.query("ROLLBACK").catch(() => {});
    lock.release();
  }
}
