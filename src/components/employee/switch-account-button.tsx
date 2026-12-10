"use client";

import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SwitchAccountButton({
  expectedEmail,
  returnUrl,
}: {
  expectedEmail: string;
  returnUrl: string;
}) {
  return (
    <Button
      type="button"
      onClick={() =>
        signOut({
          callbackUrl: `/login?callbackUrl=${encodeURIComponent(returnUrl)}`,
        })
      }
      className="gap-2 bg-amber-600 hover:bg-amber-700 text-white"
    >
      <LogOut className="h-4 w-4" />
      Logout &amp; Login sebagai {expectedEmail}
    </Button>
  );
}
