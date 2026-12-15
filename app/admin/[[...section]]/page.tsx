import { requireChatGPTUser } from "@/app/chatgpt-auth";
import { owner } from "@/lib/server";
import { Brand } from "@/app/public-shell";
import Admin from "@/app/admin/admin-client";
import { platformAdmin } from "@/lib/platform-admin";
import { workspaceNames } from "@/lib/workspace-access";
import { authMode } from "@/lib/auth-mode";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Owner workspace | Em2 Catering Platform",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ section?: string[] }> }) {
  const { section = [] } = await params;
  const signedIn = await requireChatGPTUser("/admin/" + section.join("/"));
  if (!section.length && authMode() === "password" && await platformAdmin()) redirect("/platform-admin");
  const user = await owner();
  if (!user)
    return (
      <main className="access-page">
        <Brand admin />
        <h1>Workspace access required</h1>
        <p>
          This account ({signedIn?.email}) doesn’t have access to the
          workspace, or its access has been suspended. Ask an owner to add you
          in Settings → Team &amp; access.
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
        displayName={user.displayName}
        role={user.role}
        authMode={authMode()}
        initialMode={user.workspace}
        workspaceName={workspaceNames[user.workspace]}
      />
    </>
  );
}
