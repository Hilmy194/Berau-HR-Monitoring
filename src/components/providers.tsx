"use client";

import { SessionProvider } from "next-auth/react";
import ClientToaster from "@/components/ui/client-toaster";
import { GlobalLoadingProvider } from "@/components/shell/loading-screen";
import { IdleTimeoutGuard } from "@/components/auth/idle-timeout-guard";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <IdleTimeoutGuard />
      <GlobalLoadingProvider>
        {children}
        <ClientToaster richColors position="top-right" />
      </GlobalLoadingProvider>
    </SessionProvider>
  );
}
