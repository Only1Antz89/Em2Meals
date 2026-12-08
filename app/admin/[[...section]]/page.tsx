import { requireChatGPTUser } from "@/app/chatgpt-auth";
import { owner } from "@/lib/server";
import { Brand } from "@/app/public-shell";
import Admin from "@/app/admin/admin-client";
import { authMode } from "@/lib/auth-mode";
import { platformAdmin } from "@/lib/platform-admin";
import { workspaceNames } from "@/lib/workspace-access";
import Link from "next/link";
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ section?: string[] }> }) {
  const { section = [] } = await params;
  await requireChatGPTUser("/admin/" + section.join("/"));
  if (section.length === 0 && authMode() === "clerk" && await platformAdmin()) redirect("/platform-admin");
  const user = await owner();
  if (!user)
    return (
      <main className="access-page">
        <Brand admin />
        <h1>Owner access required</h1>
        <p>
          This account isn’t assigned to an EM² business. Use the email
          address shown in your invitation, or contact EM² support.
        </p>
        <Link href="/">Back to Fork Goodness Baked</Link>
      </main>
    );
  if (section[0] === "expiry") redirect("/admin/inventory/storage-expiry");
  return (
    <>
      {authMode() === "demo" && (
        <div className="demo-access-banner" role="status">
          Local demonstration. Only sample records are available.
        </div>
      )}
      <Admin
        section={section}
        ownerEmail={user.email}
        authMode={authMode()}
        initialMode={user.workspace}
        workspaceName={workspaceNames[user.workspace]}
      />
    </>
  );
}
