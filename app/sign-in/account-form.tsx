"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

export function AccountForm({ mode, redirectTo = "/admin", token, manual = false }: {
  mode: "sign-in" | "forgot" | "reset"; redirectTo?: string; token?: string; manual?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const heading = mode === "sign-in" ? "Sign in to EM²" : mode === "forgot" ? "Reset your password" : "Choose a password";
  const subtitle = mode === "sign-in" ? "Use your work email to access your workspace."
    : mode === "forgot" ? "We’ll email a one-time link if your account exists."
      : "Use at least 12 characters. A password manager can help.";

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email") || "").trim().toLowerCase();
    const password = String(data.get("password") || "");
    if (mode === "reset" && password !== data.get("confirm")) {
      setError("The passwords don’t match."); setBusy(false); return;
    }
    const endpoint = mode === "sign-in" ? "sign-in/email" : mode === "forgot" ? "request-password-reset" : "reset-password";
    const body = mode === "sign-in" ? { email, password }
      : mode === "forgot" ? { email, redirectTo: "/reset-password" } : { token, newPassword: password };
    try {
      const response = await fetch("/api/auth/" + endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (response.status === 429) { setError("Too many attempts. Wait a few minutes and try again."); return; }
      if (response.status >= 500) { setError("Sign-in is temporarily unavailable. Please try again later."); return; }
      if (!response.ok) {
        setError(mode === "sign-in" ? "We couldn’t sign you in. Check your email and password, or ask for sign-in help."
          : mode === "reset" ? "This link is invalid or has expired. Request a fresh one." : "We couldn’t process the request. Please try again.");
        return;
      }
      if (mode === "sign-in") window.location.assign(redirectTo);
      else if (mode === "reset") window.location.replace("/sign-in?password=updated");
      else setSent(true);
    } catch { setError("We couldn’t connect. Please try again."); }
    finally { setBusy(false); }
  }

  return <div className="em2-account">
    <h1 className="em2-login-title">{heading}</h1>
    <p className="em2-login-subtitle">{subtitle}</p>
    {mode === "reset" && !token ? <p role="alert">This link is invalid or has expired. {manual ? "Ask your EM² administrator for a new link." : <Link href="/forgot-password">Request a new one.</Link>}</p>
      : sent ? <p role="status">If your account exists, a password link is on its way. Check your inbox and spam folder.</p>
      : <form onSubmit={submit}>
          {mode !== "reset" && <><label htmlFor="email">Email address</label><input id="email" name="email" type="email" autoComplete="username" required maxLength={254} placeholder="you@yourbusiness.com" /></>}
          {mode !== "forgot" && <><label htmlFor="password">{mode === "reset" ? "New password" : "Password"}</label><input id="password" name="password" type="password" required minLength={mode === "reset" ? 12 : undefined} maxLength={128} autoComplete={mode === "reset" ? "new-password" : "current-password"} /></>}
          {mode === "reset" && <><label htmlFor="confirm">Confirm password</label><input id="confirm" name="confirm" type="password" required minLength={12} maxLength={128} autoComplete="new-password" /></>}
          {mode === "sign-in" && (manual ? <Link className="em2-account__forgot" href="/forgot-password">Need help signing in?</Link> : <Link className="em2-account__forgot" href="/forgot-password">Forgot password?</Link>)}
          {error && <p className="em2-account__error" role="alert">{error}</p>}
          <button className="em2-login-primary" type="submit" disabled={busy}>
            {busy ? "Please wait…" : mode === "sign-in" ? "Sign in" : mode === "forgot" ? "Email a reset link" : "Save password"}
          </button>
        </form>}
    {mode !== "sign-in" && <Link className="em2-account__back" href="/sign-in">Back to sign-in</Link>}
  </div>;
}
