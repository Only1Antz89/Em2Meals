import { z } from "zod";
import { getDb } from "@/db";
import {
  config,
  errorResponse,
  jsonBody,
  requireAccess,
  sameOrigin,
} from "@/lib/server";
import { platformAdministratorEmails } from "@/lib/workspace-access";
import { authMode } from "@/lib/auth-mode";
import { normaliseEmail, roleInfo, roles } from "@/lib/access";
import {
  deploymentOwners,
  ensureTeamTables,
  findTeamMember,
  listAccessEvents,
  listTeamMembers,
  recordAccessEvent,
} from "@/lib/team";
import { emailProvider } from "@/lib/email";
import { accountsReady, accountMetadata, provisionAccount, sendSetupOrReset, revokeAccountSessions } from "@/lib/em2-auth";

const noStore = { headers: { "Cache-Control": "no-store" } };

function passwordReady() {
  return authMode() === "password" && config().EM2_MANUAL_ACCOUNTS !== "1" && accountsReady() && !!(emailProvider(config()) && config().EMAIL_FROM);
}

// Team access for the Settings page. Owners only.
export async function GET() {
  try {
    const me = await requireAccess("team");
    const c = config();
    return Response.json(
      {
        me: { email: normaliseEmail(me.email), source: me.source },
        authMode: authMode(),
        accountService: passwordReady(),
        emailReady: !!(emailProvider(c) && c.EMAIL_FROM),
        deploymentOwners: deploymentOwners(c).emails,
        members: await listTeamMembers(),
        events: await listAccessEvents(),
      },
      noStore,
    );
  } catch (e) {
    return errorResponse(e, 503);
  }
}

const email = z
  .string()
  .trim()
  .email("Enter a valid email address")
  .max(254)
  .transform(normaliseEmail);
const body = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("invite"),
    email,
    name: z.string().trim().max(120).default(""),
    role: z.enum(roles),
  }),
  z.object({ action: z.literal("role"), email, role: z.enum(roles) }),
  z.object({ action: z.literal("suspend"), email }),
  z.object({ action: z.literal("reactivate"), email }),
  z.object({ action: z.literal("remove"), email }),
  z.object({ action: z.literal("reset"), email }),
]);

export async function POST(req: Request) {
  try {
    const me = await requireAccess("team");
    sameOrigin(req);
    const p = body.parse(await jsonBody(req));
    const c = config();
    const actor = normaliseEmail(me.email);
    if (platformAdministratorEmails(c.PLATFORM_ADMIN_EMAILS).includes(p.email))
      return errorResponse(new Error("Platform administrators are not managed by workspace teams"), 403);
    if (c.DEMO_OWNER_EMAIL && normaliseEmail(c.DEMO_OWNER_EMAIL) === p.email)
      return errorResponse(new Error("That address is assigned to the separate demo workspace"), 403);
    const now = new Date().toISOString();
    const owners = deploymentOwners(c).emails;
    const db = getDb();
    await ensureTeamTables();

    if (p.email === actor && p.action !== "invite" && p.action !== "reset")
      throw Error(
        "You can't change your own access. Ask another owner, so nobody locks themselves out.",
      );
    if (owners.includes(p.email) && p.action !== "reset")
      throw Error(
        "This person is an owner through the deployment settings (OWNER_EMAILS). Change it there.",
      );
    const existing = await findTeamMember(p.email);
    let message = "";

    switch (p.action) {
      case "invite": {
        if (owners.includes(p.email) || p.email === actor)
          throw Error("This person already has owner access");
        if (existing)
          throw Error(
            existing.status === "active"
              ? "This person is already on the team. Change their role instead."
              : "This person is suspended. Reactivate them instead.",
          );
        await db
          .prepare(
            "INSERT INTO team_members(email,name,role,status,invited_by,created_at,updated_at) VALUES(?,?,?,'active',?,?,?)",
          )
          .bind(p.email, p.name, p.role, actor, now, now)
          .run();
        message = `${p.email} added as ${roleInfo[p.role].label}.`;
        if (passwordReady()) {
          try {
            const result = await provisionAccount(p.email, p.name || p.email);
            const account = await accountMetadata(p.email);
            if (result === "created" || !account?.emailVerified) {
              await sendSetupOrReset(p.email);
              message += " A setup email is on its way.";
            } else message += " They can sign in to their existing account.";
          } catch {
            message += " The account email couldn’t be sent. Try sending a password link again from Team & access.";
          }
        } else message += " Account email is not configured yet.";
        await recordAccessEvent({
          actor,
          action: "invite",
          target: p.email,
          detail: roleInfo[p.role].label,
        });
        break;
      }
      case "role": {
        if (!existing) throw Error("Team member not found");
        if (existing.role === p.role) {
          message = "No change.";
          break;
        }
        await db
          .prepare("UPDATE team_members SET role=?,updated_at=? WHERE email=?")
          .bind(p.role, now, p.email)
          .run();
        message = `${p.email} is now ${roleInfo[p.role].label}.`;
        await recordAccessEvent({
          actor,
          action: "role",
          target: p.email,
          detail: `${roleInfo[existing.role].label} → ${roleInfo[p.role].label}`,
        });
        break;
      }
      case "suspend":
      case "reactivate": {
        if (!existing) throw Error("Team member not found");
        const status = p.action === "suspend" ? "suspended" : "active";
        if (existing.status === status) {
          message = "No change.";
          break;
        }
        await db
          .prepare("UPDATE team_members SET status=?,updated_at=? WHERE email=?")
          .bind(status, now, p.email)
          .run();
        if (status === "suspended") await signOutEverywhere(p.email);
        message =
          status === "suspended"
            ? `${p.email} can no longer open the workspace.`
            : `${p.email} has access again.`;
        await recordAccessEvent({ actor, action: p.action, target: p.email, detail: "" });
        break;
      }
      case "remove": {
        if (!existing) throw Error("Team member not found");
        await db
          .prepare("DELETE FROM team_members WHERE email=?")
          .bind(p.email)
          .run();
        await signOutEverywhere(p.email);
        message = `${p.email} has been removed from the team.`;
        await recordAccessEvent({
          actor,
          action: "remove",
          target: p.email,
          detail: roleInfo[existing.role].label,
        });
        break;
      }
      case "reset": {
        if (p.email === actor)
          throw Error("Change your own password from My account.");
        if (!existing && !owners.includes(p.email))
          throw Error("Team member not found");
        if (existing?.status === "suspended")
          throw Error("Reactivate this person before sending a reset link.");
        if (!passwordReady()) throw Error("EM² password email is not configured.");
        await provisionAccount(p.email, existing?.name || p.email);
        await sendSetupOrReset(p.email);
        message = "A password link was sent to their registered email.";
        await recordAccessEvent({ actor, action: "reset", target: p.email, detail: "Emailed owner-only password link" });
        break;
      }
    }
    return Response.json(
      {
        message,
        members: await listTeamMembers(),
        events: await listAccessEvents(),
      },
      noStore,
    );
  } catch (e) {
    return errorResponse(e);
  }
}

async function signOutEverywhere(email: string) {
  if (authMode() !== "password" || !accountsReady()) return;
  try { await revokeAccountSessions(email); }
  catch { console.error("EM² account session revocation failed"); }
}
