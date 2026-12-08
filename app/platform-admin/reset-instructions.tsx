"use client";

import { useState } from "react";

export function ResetInstructions() {
  const [result, setResult] = useState("");
  async function copy() {
    const link = new URL("/sign-in", window.location.origin);
    const instructions = `Open ${link.href}, enter your EM² login email, and select “Forgot password?” to reset it. Use the verification message sent to your own inbox. Never share your password or verification code.`;
    try {
      await navigator.clipboard.writeText(instructions);
      setResult("Instructions copied.");
    } catch {
      setResult("Couldn’t copy. You can still share the sign-in link.");
    }
  }
  return (
    <div className="pa-copy">
      <button type="button" onClick={() => void copy()}>Copy reset instructions</button>
      <span role="status" aria-live="polite">{result}</span>
    </div>
  );
}
