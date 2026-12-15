import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { manualAccountSetup } from "@/lib/em2-auth";
import { authMode } from "@/lib/auth-mode";
import { SignInShell } from "../sign-in-shell";
import { AccountForm } from "../account-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sign in | EM² Catering Platform", robots: { index: false, follow: false } };

export default async function SignInPage({ searchParams }: {
  searchParams: Promise<{ redirect_url?: string; password?: string }>;
}) {
  if (authMode() !== "password") redirect("/admin");
  const query = await searchParams;
  const requested = query.redirect_url;
  const next = typeof requested === "string" && /^\/(?:admin|platform-admin)(?:[/?#]|$)/.test(requested)
    && !/[\\\x00-\x1f]/.test(requested) ? requested : "/admin";
  return <SignInShell>
    {query.password === "updated" && <p role="status">Your password was saved. You can sign in now.</p>}
    <AccountForm manual={manualAccountSetup()} mode="sign-in" redirectTo={next} />
  </SignInShell>;
}
