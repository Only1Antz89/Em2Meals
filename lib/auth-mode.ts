export type AuthMode = "demo" | "password" | "chatgpt";

export function authMode(): AuthMode {
  const mode = process.env.AUTH_MODE;
  // Standalone Vercel never trusts demo mode or embedded-host identity headers.
  if (process.env.VERCEL === "1") return "password";
  if (mode === "demo" && process.env.NODE_ENV === "production") return "chatgpt";
  if (mode === "demo" || mode === "password") return mode;
  return "chatgpt";
}
