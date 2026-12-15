"use client";

import { useState, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, Loader2, LogIn, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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
      return "Akun tidak terdaftar. Email Anda tidak ditemukan di data karyawan maupun Manajemen Pengguna.";
    case "DomainNotAllowed":
      return "Akun tidak terdaftar";
    case "AccessDenied":
      return "Akses ditolak. Pastikan email Google Anda terverifikasi dan terdaftar di Manajemen Pengguna.";
    case "DatabaseError":
      return "Gagal terhubung ke database lokal saat memverifikasi akun. Pastikan PostgreSQL lokal aktif.";
    case "ManualLoginDisabled":
      return "Login manual dinonaktifkan. Gunakan Google SSO.";
    case "SessionExpired":
      return "Sesi Anda berakhir karena tidak ada aktivitas (timeout 30 menit). Silakan login kembali.";
    case "InvalidCredentials":
      return "Email atau password salah.";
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

export function LoginForm({ manualLoginEnabled = false }: { manualLoginEnabled?: boolean }) {
  const searchParams = useSearchParams();
  const callbackUrl = searchParams?.get("callbackUrl");
  const queryErrorMessage = getLoginErrorMessage(searchParams?.get("error"));
  const [loading, setLoading] = useState(false);
  const [manualLoading, setManualLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [manualError, setManualError] = useState<string | null>(null);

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

  const handleManualSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setManualError(null);
    setManualLoading(true);
    try {
      const targetUrl = getSafeCallbackUrl(callbackUrl) || "/";
      const res = await signIn("credentials", {
        email: email.trim(),
        password,
        redirect: false,
        callbackUrl: targetUrl,
      });

      if (!res || res.error || !res.ok) {
        const msg = getLoginErrorMessage(res?.error) || "Gagal masuk. Periksa email dan password Anda.";
        setManualError(msg);
        toast.error(msg);
        setManualLoading(false);
        return;
      }

      try {
        localStorage.setItem("harmoni_last_activity", String(Date.now()));
      } catch {
        // ignore
      }
      window.location.assign(targetUrl);
    } catch {
      setManualError("Terjadi kendala saat login manual.");
      toast.error("Terjadi kendala saat login manual.");
      setManualLoading(false);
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
        {(queryErrorMessage || manualError) && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="leading-relaxed">{manualError || queryErrorMessage}</p>
          </div>
        )}

        <Button
          type="button"
          variant="outline"
          className="h-11 w-full gap-2.5 border-slate-300 bg-white text-sm font-semibold text-slate-800 shadow-xs hover:bg-slate-50"
          onClick={handleGoogleSignIn}
          disabled={loading || manualLoading}
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleIcon />}
          {loading ? "Menghubungkan ke Google..." : "Masuk dengan Google"}
        </Button>

        {manualLoginEnabled && (<>
        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-border/70" />
          <span className="mx-3 shrink-0 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            atau login manual
          </span>
          <div className="flex-grow border-t border-border/70" />
        </div>

        <form onSubmit={handleManualSignIn} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="login-email" className="text-xs font-medium">
              Email
            </Label>
            <Input
              id="login-email"
              type="email"
              placeholder="nama@beraucoal.co.id"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={loading || manualLoading}
              className="h-10 bg-background"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="login-password" className="text-xs font-medium">
              Password
            </Label>
            <Input
              id="login-password"
              type="password"
              placeholder="Masukkan password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={loading || manualLoading}
              className="h-10 bg-background"
            />
          </div>
          <Button
            type="submit"
            className="h-10 w-full gap-2 text-sm font-semibold"
            disabled={loading || manualLoading}
          >
            {manualLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogIn className="h-4 w-4" />
            )}
            {manualLoading ? "Memverifikasi..." : "Masuk Manual"}
          </Button>
        </form>
        </>)}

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
