import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { manualAccountSetup } from "@/lib/em2-auth";
import { authMode } from "@/lib/auth-mode";
import { SignInShell } from "../sign-in/sign-in-shell";
import { AccountForm } from "../sign-in/account-form";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Choose a password | EM²", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default async function ResetPassword({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  if (authMode() !== "password") redirect("/admin");
  const { token } = await searchParams;
  return <SignInShell><AccountForm manual={manualAccountSetup()} mode="reset" token={typeof token === "string" && /^[a-zA-Z0-9_-]{20,128}$/.test(token) ? token : undefined} /></SignInShell>;
}
