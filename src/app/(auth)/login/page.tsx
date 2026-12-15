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
  if (session?.user?.id && session?.user?.role) {
    const dest = getDefaultDestination(session.user.role);
    if (dest !== "/login") {
      redirect(dest);
    }
  }
  const manualLoginEnabled = process.env.ENABLE_MANUAL_LOGIN === "true";
  return (
    <Suspense fallback={null}>
      <LoginForm manualLoginEnabled={manualLoginEnabled} />
    </Suspense>
  );
}
