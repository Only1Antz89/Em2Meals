import { SignIn } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import type { Metadata } from "next";

import { authMode } from "@/lib/auth-mode";
import { SignInShell } from "../sign-in-shell";

export const metadata: Metadata = {
  title: "Sign in | EM² Catering Platform",
  robots: { index: false, follow: false },
};

export default function SignInPage() {
  if (authMode() !== "clerk") redirect("/admin");
  return (
    <SignInShell>
      <SignIn
        fallbackRedirectUrl="/admin"
        appearance={{
          variables: {
            colorPrimary: "#1d2e38",
            colorBackground: "#f7f5ef",
            colorForeground: "#1d2e38",
            colorMutedForeground: "#48575b",
            colorInput: "#fffefb",
            colorInputForeground: "#1d2e38",
            borderRadius: "5px",
            fontFamily: "Arial, Helvetica, sans-serif",
          },
          elements: {
            rootBox: "em2-clerk-root",
            cardBox: "em2-clerk-cardbox",
            card: "em2-clerk-card",
            headerTitle: "em2-clerk-title",
            headerSubtitle: "em2-clerk-subtitle",
            formFieldInput: "em2-clerk-input",
            formButtonPrimary: "em2-clerk-primary",
            footerAction: "em2-clerk-signup",
          },
        }}
      />
    </SignInShell>
  );
}
