import { readPublishedMenu } from "@/lib/server";

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    // This is the same stripped public menu snapshot the storefront rendered before separation.
    return Response.json({ menu: await readPublishedMenu() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Published menu temporarily unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
