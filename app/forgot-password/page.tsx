import { redirect } from "next/navigation";
import { authMode } from "@/lib/auth-mode";
import { SignInShell } from "../sign-in/sign-in-shell";
import { AccountForm } from "../sign-in/account-form";
export const metadata = { title: "Reset your password | EM²", robots: { index: false, follow: false } };
export default function ForgotPassword() {
  if (authMode() !== "password") redirect("/admin");
  return <SignInShell><AccountForm mode="forgot" /></SignInShell>;
}
