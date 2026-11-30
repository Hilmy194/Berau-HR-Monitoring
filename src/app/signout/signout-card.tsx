"use client";

import { useEffect, useState } from "react";
import { signOut, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Loader2, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SignOutCard() {
  const router = useRouter();
  const { status } = useSession();
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!signingOut && status === "unauthenticated") {
      window.location.replace("/login");
    }
  }, [signingOut, status]);

  async function handleConfirmSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut({ redirect: false });
    } finally {
      window.location.replace("/login");
    }
  }

  function handleCancel() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/");
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-linear-to-br from-slate-100 via-slate-50 to-emerald-50/60 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200/80 bg-white p-7 text-center shadow-xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-[#2F8F22]">
          <LogOut className="h-6 w-6" />
        </div>

        <h1 className="mt-4 text-xl font-bold text-slate-900">Logout?</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          Apakah Anda yakin ingin keluar dari sesi kerja Harmoni?
        </p>

        <div className="mt-6 space-y-2.5">
          <Button
            type="button"
            onClick={handleConfirmSignOut}
            disabled={signingOut}
            className="w-full h-10 rounded-lg bg-[#2F8F22] hover:bg-[#25731a] text-white font-semibold"
          >
            {signingOut && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {signingOut ? "Sedang Keluar..." : "Ya, Logout"}
          </Button>

          <Button
            type="button"
            variant="ghost"
            onClick={handleCancel}
            disabled={signingOut}
            className="w-full h-10 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold"
          >
            Batal
          </Button>
        </div>
      </div>
    </div>
  );
}
