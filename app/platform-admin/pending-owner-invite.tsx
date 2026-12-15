"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function PendingOwnerInvite({ address, previous }: { address: string; previous: string }) {
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [relayEnvelope, setRelayEnvelope] = useState("");
  const router = useRouter();
  return <form onSubmit={async (event) => {
    event.preventDefault();
    if (!confirmed || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/platform-admin/owner-invite", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: address }),
      });
      const { result, envelope } = (await res.json()) as { result?: string; envelope?: string };
      if (result === "relay_prepared" && envelope) setRelayEnvelope(envelope);
      setStatus(result === "relay_prepared" ? "A one-time invite was sealed for IntAillium Support. Not yet sent." : result === "accepted" ? "The mail provider accepted the invite." :
        result === "delivery_unconfirmed" ? "The login is set to this address. Delivery could not be confirmed. Don’t resend while the link is still valid." :
        result === "link_outstanding" ? "A previous request or a one-time link is still active." :
        result === "not_pending" ? "No eligible pending owner account. Nothing was sent." :
        "The invite could not be confirmed. Refresh to check the saved login.");
      setConfirmed(false);
      router.refresh();
    } catch {
      setStatus("The server didn’t confirm the invite. Refresh before retrying.");
      setConfirmed(false);
    } finally { setBusy(false); }
  }}>
    <p>{previous ? <>Correct <strong>{previous}</strong> to <strong>{address}</strong> for the live workspace.</> : <>Send a fresh invite to <strong>{address}</strong> for the live workspace.</>}</p>
    <label><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} disabled={busy} /> Confirm this login and send from IntAillium Support</label>
    <div className="pa-actions"><button type="submit" className="pa-button" disabled={busy || !confirmed}>{busy ? "Sending…" : previous ? "Correct login and send" : "Send owner invite"}</button></div>
    <p role="status">{status}</p>
    {relayEnvelope && <output aria-label="Encrypted Support package">{relayEnvelope}</output>}
  </form>;
}
