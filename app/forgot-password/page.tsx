import Link from "next/link";
import { redirect } from "next/navigation";
import { manualAccountSetup } from "@/lib/em2-auth";
import { authMode } from "@/lib/auth-mode";
import { SignInShell } from "../sign-in/sign-in-shell";
import { AccountForm } from "../sign-in/account-form";
export const dynamic = "force-dynamic";
export const metadata = { title: "Reset your password | EM²", robots: { index: false, follow: false } };
export default function ForgotPassword() {
  if (authMode() !== "password") redirect("/admin");
  if (manualAccountSetup()) return <SignInShell><div className="em2-account">
    <h1 className="em2-login-title">Need help signing in?</h1>
    <p className="em2-login-subtitle">Ask your EM² administrator for a one-time password setup link. This page does not send email.</p>
    <Link className="em2-account__back" href="/sign-in">Back to sign-in</Link>
  </div></SignInShell>;
  return <SignInShell><AccountForm mode="forgot" /></SignInShell>;
}
