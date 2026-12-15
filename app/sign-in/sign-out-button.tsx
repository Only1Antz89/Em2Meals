"use client";

import { useState } from "react";
export function Em2SignOutButton() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return <>
    <button className="signout" type="button" disabled={busy} onClick={async () => {
      setBusy(true); setFailed(false);
      try {
        const result = await fetch("/api/auth/sign-out", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
        if (!result.ok) throw new Error();
        window.location.replace("/sign-in");
      } catch { setFailed(true); }
      finally { setBusy(false); }
    }}>{busy ? "Signing out…" : "Sign out"}</button>
    {failed && <small role="alert">Couldn’t sign out. Please try again.</small>}
  </>;
}
