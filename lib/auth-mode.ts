export type AuthMode = "demo" | "password" | "chatgpt";

export function authMode(): AuthMode {
  const mode = process.env.AUTH_MODE;
  // Standalone Vercel never trusts demo mode or embedded-host identity headers.
  if (process.env.VERCEL === "1") return "password";
  // A production build only runs in demo mode for the local CI smoke test,
  // which opts in explicitly. Vercel is already forced to passwords above.
  if (
    mode === "demo" &&
    process.env.NODE_ENV === "production" &&
    process.env.EM2_CI_DEMO !== "1"
  )
    return "chatgpt";
  if (mode === "demo" || mode === "password") return mode;
  return "chatgpt";
}
