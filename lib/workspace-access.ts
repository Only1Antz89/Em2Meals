export type WorkspaceId = "live" | "sample";
export const workspaceNames: Record<WorkspaceId, string> = {
  live: "Fork Goodness Baked",
  sample: "Juniper Table Catering",
};

const list = (value?: string) => (value ?? "").split(",").map((item) => item.trim()).filter(Boolean);

export function assignedWorkspace(
  user: { email: string; userId: string },
  setup: { demo: boolean; workspaceOwner?: string; demoOwner?: string; ownerEmails?: string; ownerIds?: string },
): WorkspaceId | null {
  if (setup.demo) return user.userId === "demo-owner" ? "sample" : null;
  const email = user.email.trim().toLowerCase();
  const isLive = list([setup.workspaceOwner, setup.ownerEmails].filter(Boolean).join(","))
    .some((address) => address.toLowerCase() === email) || list(setup.ownerIds).includes(user.userId);
  const isSample = !!setup.demoOwner?.trim() && setup.demoOwner.trim().toLowerCase() === email;
  if (isLive === isSample) return null;
  return isLive ? "live" : "sample";
}

/** Client parameters express intent; only the authenticated account decides scope. */
export function workspaceForRequest(user: { workspace: WorkspaceId }, requested?: string | null): WorkspaceId | null {
  return requested == null || requested === user.workspace ? user.workspace : null;
}

/** Platform administrator identities are managed by the release operator, not workspace teams. */
export function platformAdministratorEmails(value?: string) {
  return [...new Set(list(value).map((email) => email.toLowerCase()))];
}
