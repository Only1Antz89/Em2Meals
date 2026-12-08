import { addStorefrontCors, requirePublicStorefrontOrLocalOrigin, storefrontPreflight } from "@/lib/storefront-origin";
import { z } from "zod";
import { jsonBody, errorResponse } from "@/lib/server";
import { searchPlaces } from "@/lib/places";
import { rateLimit } from "@/lib/upgrade-server";
export const OPTIONS = storefrontPreflight;
export async function POST(req: Request) {
  return addStorefrontCors(req, await acceptPublicRequest(req));
}
async function acceptPublicRequest(req: Request) {
  try {
    requirePublicStorefrontOrLocalOrigin(req);
    const { query } = z
      .object({ query: z.string().trim().min(3).max(200) })
      .parse(await jsonBody(req));
    await rateLimit(req, "public-places", 40);
    return Response.json({ places: await searchPlaces(query) });
  } catch (e) {
    return errorResponse(e);
  }
}
