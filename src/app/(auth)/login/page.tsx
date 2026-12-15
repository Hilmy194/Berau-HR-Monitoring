import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getDefaultDestination } from "@/lib/roles";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in - Harmoni" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getServerSession(authOptions);
  if (session?.user?.id) {
    redirect(getDefaultDestination(session.user.role));
  }
  const manualLoginEnabled = process.env.ENABLE_MANUAL_LOGIN === "true";
  return (
    <Suspense fallback={null}>
      <LoginForm manualLoginEnabled={manualLoginEnabled} />
    </Suspense>
  );
}
