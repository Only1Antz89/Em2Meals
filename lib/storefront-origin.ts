export const storefrontOrigin = "https://fork-goodness-baked.vercel.app";

function fromStorefront(req: Request) {
  return req.headers.get("origin") === storefrontOrigin;
}

export function requirePublicStorefrontOrLocalOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (origin !== new URL(req.url).origin && !fromStorefront(req))
    throw new Error("Invalid request origin");
}

export function addStorefrontCors(req: Request, result: Response) {
  if (fromStorefront(req)) {
    result.headers.set("Access-Control-Allow-Origin", storefrontOrigin);
    result.headers.append("Vary", "Origin");
  }
  return result;
}

export function storefrontPreflight(req: Request) {
  if (!fromStorefront(req) || req.headers.get("access-control-request-method") !== "POST")
    return new Response(null, { status: 403 });
  const requested = req.headers.get("access-control-request-headers")?.toLowerCase().split(",").map(s => s.trim()).filter(Boolean) ?? [];
  if (requested.some(s => s !== "content-type")) return new Response(null, { status: 403 });
  return addStorefrontCors(req, new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "300",
      "Cache-Control": "no-store",
    },
  }));
}
