import { platformAdmin } from "@/lib/platform-admin";
import { sendPendingOwnerInvite } from "@/lib/platform-owner-invite";

export const runtime = "nodejs";
const headers = { "Cache-Control": "no-store" };
const reply = (status: number, result: string) => Response.json({ result }, { status, headers });

export async function POST(req: Request) {
  if (!process.env.BETTER_AUTH_URL || req.headers.get("origin") !== process.env.BETTER_AUTH_URL ||
      new URL(req.url).origin !== process.env.BETTER_AUTH_URL) return reply(403, "origin_rejected");
  if (!(await platformAdmin())) return reply(404, "not_found");
  if (!req.headers.get("content-type")?.startsWith("application/json")) return reply(415, "invalid_request");
  const raw = await req.text();
  if (raw.length > 512) return reply(400, "invalid_request");
  const body = await Promise.resolve().then(() => JSON.parse(raw)).catch(() => null);
  if (!body || typeof body.email !== "string") return reply(400, "invalid_request");
  try {
    const result = await sendPendingOwnerInvite(body.email.trim().toLowerCase());
    if (typeof result === "object") return Response.json({ result: "relay_prepared", envelope: result.relayEnvelope }, { headers });
    return reply(result === "accepted" ? 200 : result === "unavailable" ? 503 : 409, result);
  } catch {
    return reply(503, "unavailable");
  }
}
