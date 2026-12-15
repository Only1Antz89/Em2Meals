import { accountsReady, em2Accounts, publicAccountEndpoint } from "@/lib/em2-auth";
import { authMode } from "@/lib/auth-mode";

export const runtime = "nodejs";
const noStore = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };

async function handle(req: Request, { params }: { params: Promise<{ all: string[] }> }) {
  const path = (await params).all.join("/");
  if (authMode() !== "password" || !publicAccountEndpoint(req.method, path))
    return Response.json({ error: "Not found" }, { status: 404, headers: noStore });
  if (!accountsReady()) return Response.json({ error: "Sign-in is temporarily unavailable" }, { status: 503, headers: noStore });
  if (req.method === "POST" && req.headers.get("origin") !== process.env.BETTER_AUTH_URL)
    return Response.json({ error: "Request origin rejected" }, { status: 403, headers: noStore });
  const result = await em2Accounts().auth.handler(req);
  const response = new Response(result.body, result);
  for (const [key, value] of Object.entries(noStore)) response.headers.set(key, value);
  return response;
}

export const GET = handle;
export const POST = handle;
