"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function getSafeCallbackUrl(callbackUrl: string | null | undefined) {
  if (!callbackUrl) return null;

  try {
    const url = new URL(callbackUrl, window.location.origin);
    const isSameOrigin = url.origin === window.location.origin;
    const isLoginPage = url.pathname === "/login";
    const isAuthApi = url.pathname.startsWith("/api/auth");
    const isDefaultEntry =
      url.pathname === "/" || url.pathname === "/admin" || url.pathname === "/workspaces";

    if (!isSameOrigin || isLoginPage || isAuthApi || isDefaultEntry) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

function getLoginErrorMessage(errorCode: string | null | undefined): string | null {
  if (!errorCode) return null;

  switch (errorCode) {
    case "AccountNotRegistered":
      return "Email Anda belum terdaftar di Manajemen Pengguna. Silakan hubungi Admin HR untuk didaftarkan.";
    case "DomainNotAllowed":
      return "Akun tidak terdaftar";
    case "AccessDenied":
      return "Akses ditolak. Pastikan email Google Anda terverifikasi dan terdaftar di Manajemen Pengguna.";
    case "DatabaseError":
      return "Gagal terhubung ke database lokal saat memverifikasi akun. Pastikan PostgreSQL lokal aktif.";
    case "OAuthSignin":
    case "OAuthCallback":
    case "OAuthCreateAccount":
    case "Callback":
      return `Gagal terhubung ke Google SSO. Pastikan konfigurasi OAuth aktif lalu coba kembali. (Kode: ${errorCode})`;
    default:
      return "Gagal masuk menggunakan Google SSO. Silakan coba kembali.";
  }
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function LoginForm() {
  const searchParams = useSearchParams();
  const callbackUrl = searchParams?.get("callbackUrl");
  const queryErrorMessage = getLoginErrorMessage(searchParams?.get("error"));
  const [loading, setLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    try {
      const targetUrl = getSafeCallbackUrl(callbackUrl) || "/";
      await signIn("google", { callbackUrl: targetUrl });
    } catch {
      toast.error("Terjadi kendala saat menghubungkan ke Google SSO.");
      setLoading(false);
    }
  };

  return (
    <Card className="overflow-hidden border-border/60 shadow-lg shadow-slate-200/60">
      <CardHeader className="space-y-4 pb-5">
        <div className="space-y-1.5">
          <CardTitle className="text-2xl">Masuk ke Harmoni</CardTitle>
          <CardDescription>
            Gunakan akun Google perusahaan Anda yang terdaftar di Manajemen Pengguna.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 border-t bg-muted/20 pt-6">
        {queryErrorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="leading-relaxed">{queryErrorMessage}</p>
          </div>
        )}

        <Button
          type="button"
          variant="outline"
          className="h-11 w-full gap-2.5 border-slate-300 bg-white text-sm font-semibold text-slate-800 shadow-xs hover:bg-slate-50"
          onClick={handleGoogleSignIn}
          disabled={loading}
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleIcon />}
          {loading ? "Menghubungkan ke Google..." : "Masuk dengan Google"}
        </Button>

        <div className="flex items-start gap-2 rounded-lg border border-border/60 bg-background/70 p-3 text-[11px] text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <p className="leading-relaxed">
            Akses dan peran Anda mengikuti pengaturan email pada menu{" "}
            <span className="font-medium text-foreground">Manajemen Pengguna</span>.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
