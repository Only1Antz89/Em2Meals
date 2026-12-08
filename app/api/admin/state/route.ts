import {
  owner,
  workspaceForRequest,
  importEnquiries,
  loadState,
  readEnquiries,
  errorResponse,
  integrationStatus,
} from "@/lib/server";
export async function GET(req: Request) {
  try {
    const user = await owner();
    if (!user) return errorResponse(Error("Owner access required"), 403);
    const mode = workspaceForRequest(user, new URL(req.url).searchParams.get("mode"));
    if (!mode) return errorResponse(Error("Workspace access denied"), 403);
    if (mode === "live") await importEnquiries();
    return Response.json(
      {
        ...(await loadState(mode)),
        enquiries: mode === "live" ? await readEnquiries() : [],
        integrations: integrationStatus(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return errorResponse(e, 503);
  }
}
