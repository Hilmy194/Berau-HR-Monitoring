import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in - Harmoni" };
export const dynamic = "force-dynamic";

export default function LoginPage() {
  const manualLoginEnabled = process.env.ENABLE_MANUAL_LOGIN === "true";
  return (
    <Suspense fallback={null}>
      <LoginForm manualLoginEnabled={manualLoginEnabled} />
    </Suspense>
  );
}
