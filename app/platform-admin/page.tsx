import Link from "next/link";
import { Em2SignOutButton } from "@/app/sign-in/sign-out-button";
import { notFound } from "next/navigation";
import { listPlatformBusinesses, platformAdmin } from "@/lib/platform-admin";
import { ownerInviteSettings } from "@/lib/platform-owner-invite";
import { PendingOwnerInvite } from "./pending-owner-invite";
import { ResetInstructions } from "./reset-instructions";
import "./platform-admin.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Platform administration | EM²", robots: { index: false, follow: false } };

function formatTime(time: string | number | null, fallback: string) {
  if (time === null) return fallback;
  const date = new Date(time);
  if (!Number.isFinite(date.getTime())) return fallback;
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London",
  }).format(date);
}

export default async function PlatformAdminPage() {
  const admin = await platformAdmin();
  if (!admin) notFound();
  const businesses = (await listPlatformBusinesses()).filter((entry) => entry.id !== "sample" || entry.email);
  const registered = businesses.filter(({ signup }) =>
    ["Signed in", "Account created", "Email verification pending", "Account restricted"].includes(signup),
  ).length;
  const invite = ownerInviteSettings();
  const live = businesses.find(({ id }) => id === "live");
  const canInvite = invite && ["Not registered", "Email verification pending"].includes(live?.signup ?? "");
  const unknown = businesses.some(({ signup }) => signup === "Status unverified");
  return (
    <main className="pa-shell">
      <header className="pa-header"><div className="pa-mark"><strong>EM²</strong><span>Catering Platform</span></div><div><Link href="/">Back to website</Link> <Em2SignOutButton /></div></header>
      <div className="pa-main">
        <div className="pa-masthead">
          <div><p className="pa-eyebrow">Platform administration</p><h1>Business overview</h1><p>Track workspace activity and help business owners get back into their accounts.</p></div>
          <div className="pa-access"><span>Super admin</span><strong>{admin.name}</strong></div>
        </div>
        <div className="pa-metrics" aria-label="Business totals">
          <article><span>Businesses configured</span><strong>{businesses.length}</strong></article>
          <article><span>Registered owner accounts</span><strong>{unknown ? "—" : registered}</strong>{unknown && <small>Account status unverified</small>}</article>
          <article><span>Demo workspaces</span><strong>{businesses.filter(({ id }) => id === "sample").length}</strong></article>
        </div>
        <section className="pa-card" aria-labelledby="pa-businesses">
          <div className="pa-section-head"><h2 id="pa-businesses">Businesses</h2><p>Live and demo activity are shown separately. Customer and recipe data aren’t loaded here.</p></div>
          <div className="pa-table-wrap"><table className="pa-table">
            <thead><tr><th scope="col">Business</th><th scope="col">Owner login</th><th scope="col">Signup status</th><th scope="col">Last sign-in</th><th scope="col">Workspace activity</th></tr></thead>
            <tbody>{businesses.map((business) => <tr key={business.id}>
              <th scope="row">{business.name}<span className={`pa-tag pa-tag--${business.id}`}>{business.category}</span></th>
              <td>{business.email || "Not configured"}</td>
              <td>{business.signup}</td>
              <td>{formatTime(business.lastSignIn, "—")}</td>
              <td>{business.activityAvailable ? formatTime(business.updatedAt, "No activity recorded") : "Unavailable"}{business.revision !== null && <small>Revision {business.revision}</small>}</td>
            </tr>)}</tbody></table></div>
        </section>
        <section className="pa-card pa-support" aria-labelledby="pa-support">
          <div className="pa-section-head"><p className="pa-eyebrow">Account support</p><h2 id="pa-support">Password reset</h2><p>Direct the owner to sign in with their registered email and choose <strong>Forgot password?</strong>. They complete verification themselves. Admins never need an owner’s password or verification code.</p></div>
          {canInvite && <PendingOwnerInvite address={invite.email} previous={live?.signup === "Not registered" ? invite.previous : ""} />}
          <div className="pa-actions"><Link href="/sign-in" className="pa-button">Open sign-in</Link><ResetInstructions /></div>
        </section>
      </div>
    </main>
  );
}
