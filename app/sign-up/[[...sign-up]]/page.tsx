import { SignUp } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import { authMode } from "@/lib/auth-mode";

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ __clerk_ticket?: string | string[] }> }) {
  if (authMode() !== "clerk") redirect("/admin");
  const { __clerk_ticket: ticket } = await searchParams;
  if (typeof ticket !== "string" || !ticket.trim()) redirect("/sign-in");
  return (
    <main className="access-page">
      <h1>Set up your EM² account</h1>
      <p>Complete the invitation using your work email address.</p>
      <SignUp fallbackRedirectUrl="/admin" />
    </main>
  );
}
