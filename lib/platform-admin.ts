import { getChatGPTUser } from "@/app/chatgpt-auth";
import { accountMetadata, accountsReady } from "./em2-auth";
import { platformAdministratorEmails } from "./workspace-access";
import { authMode } from "@/lib/auth-mode";
import { getDb } from "@/db";

export async function platformAdmin() {
  if (authMode() !== "password") return null;
  const allowed = platformAdministratorEmails(process.env.PLATFORM_ADMIN_EMAILS);
  if (!allowed.length) return null;

  const user = await getChatGPTUser();
  if (!user || !allowed.includes(user.email.toLowerCase())) return null;
  return { name: user.displayName || user.email };

}

type WorkspaceActivity = { id: string; revision: number; updated_at: string };
type Signup = "Signed in" | "Account created" | "Email verification pending" | "Account restricted" | "Not registered" | "Not configured" | "Status unverified";
type AccountStatus = { signup: Signup; lastSignIn: number | null };

export async function listPlatformBusinesses() {
  const registry = [
    { id: "live", name: "Fork Goodness Baked", category: "Live business",
      email: (process.env.WORKSPACE_OWNER_EMAIL || "").trim().toLowerCase() },
    { id: "sample", name: "Juniper Table Catering", category: "Demo business",
      email: process.env.DEMO_OWNER_EMAIL?.trim().toLowerCase() || "" },
  ];

  const activity = (async () => {
    try {
      const { results } = await getDb().prepare(
        "SELECT id, revision, updated_at FROM workspaces WHERE id IN (?, ?)",
      ).bind("live", "sample").all<WorkspaceActivity>();
      return results;
    } catch {
      return null;
    }
  })();

  const accountStatus = async (email: string): Promise<AccountStatus> => {
    if (!email) return { signup: "Not configured", lastSignIn: null };
    try {
      if (!accountsReady()) return { signup: "Status unverified", lastSignIn: null };
      const owner = await accountMetadata(email);
      if (!owner) return { signup: "Not registered", lastSignIn: null };
      if (owner.banned) return { signup: "Account restricted", lastSignIn: null };
      if (!owner.emailVerified) return { signup: "Email verification pending", lastSignIn: null };
      return { signup: owner.last_sign_in ? "Signed in" : "Account created", lastSignIn: owner.last_sign_in?.getTime() ?? null };
    } catch {
      return { signup: "Status unverified", lastSignIn: null };
    }
  };

  const [rows, ...accounts] = await Promise.all([activity, ...registry.map(({ email }) => accountStatus(email))] as const);
  return registry.map((business, index) => {
    const row = rows?.find(({ id }) => id === business.id);
    return { ...business, ...accounts[index], activityAvailable: rows !== null,
      revision: row?.revision ?? null, updatedAt: row?.updated_at ?? null };
  });
}
