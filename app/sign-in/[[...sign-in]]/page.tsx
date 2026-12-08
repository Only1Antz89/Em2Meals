import { SignIn } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import { authMode } from "@/lib/auth-mode";

export default function SignInPage() {
  if (authMode() !== "clerk") redirect("/admin");
  return (
    <main className="access-page">
      <h1>Log in to EM²</h1>
      <p>Use the email address assigned to your catering business.</p>
      <SignIn fallbackRedirectUrl="/admin" />
    </main>
  );
}
