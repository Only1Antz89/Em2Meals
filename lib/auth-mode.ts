export type AuthMode = "demo" | "clerk" | "chatgpt";

export function authMode(): AuthMode {
  const mode = process.env.AUTH_MODE;
  // Standalone Vercel must never honour open demo auth or embedded host headers.
  if (process.env.VERCEL === "1") return "clerk";
  if (mode === "demo" && process.env.NODE_ENV === "production") return "chatgpt";
  if (mode === "demo" || mode === "clerk") return mode;
  return "chatgpt";
}
