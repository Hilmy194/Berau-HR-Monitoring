import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Presentation,
  ShieldAlert,
} from "lucide-react";
import { requireAuth } from "@/lib/session";
import { listAssignedPresentationSessionsForPanelist } from "@/lib/services/panelist-presentation.service";
import { SwitchAccountButton } from "@/components/employee/switch-account-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const metadata = {
  title: "Penilaian Panelist — Harmoni",
};

export default async function EmployeePanelistScoringPage({
  searchParams,
}: {
  searchParams: Promise<{ sessionId?: string; expectedEmail?: string }>;
}) {
  const [session, params] = await Promise.all([requireAuth(), searchParams]);
  const currentEmail = (session.user.email || "").toLowerCase().trim();
  const currentName = (session.user.name || "").toLowerCase().trim();
  const expectedEmail = (params.expectedEmail || "").toLowerCase().trim();

  if (expectedEmail && currentEmail !== expectedEmail) {
    const returnUrl = `/panelist-scoring${
      params.sessionId
        ? `?sessionId=${encodeURIComponent(params.sessionId)}&expectedEmail=${encodeURIComponent(expectedEmail)}`
        : `?expectedEmail=${encodeURIComponent(expectedEmail)}`
    }`;

    return (
      <div className="space-y-6">
        <Card className="border-amber-200 bg-amber-50/70">
          <CardContent className="py-12 px-6 text-center space-y-4">
            <ShieldAlert className="mx-auto h-10 w-10 text-amber-600" />
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-amber-950">
                Akun Login Tidak Sesuai dengan Panelist Tujuan
              </h2>
              <p className="text-sm text-amber-900">
                Tautan penilaian ini ditujukan khusus untuk panelist{" "}
                <strong className="underline">{expectedEmail}</strong>, sedangkan Anda saat ini masih login sebagai{" "}
                <strong>{session.user.email}</strong>.
              </p>
              <p className="text-xs text-amber-800">
                Silakan logout terlebih dahulu dan login ulang menggunakan akun panelist yang sesuai.
              </p>
            </div>
            <div className="pt-2">
              <SwitchAccountButton expectedEmail={expectedEmail} returnUrl={returnUrl} />
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Jika link email membawa sessionId dan akun sudah sesuai, langsung buka halaman form sesi tersebut
  if (params.sessionId) {
    redirect(`/panelist-scoring/${params.sessionId}`);
  }

  const assignedSessions = await listAssignedPresentationSessionsForPanelist(
    session.user.email,
    session.user.name
  );

  const pendingCount = assignedSessions.filter((s) => {
    const myAssignment = s.assignments.find(
      (a) =>
        (currentEmail && (a.panelistEmail || "").trim().toLowerCase() === currentEmail) ||
        (currentName && a.panelistName.trim().toLowerCase() === currentName)
    );
    return myAssignment?.status !== "SUBMITTED";
  }).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-emerald-700">
            <ClipboardCheck className="h-5 w-5" />
            <span className="text-xs font-bold uppercase tracking-wider">Panelist Evaluation</span>
          </div>
          <h2 className="mt-1 text-xl font-bold text-slate-900">
            Penilaian Presentasi Panelist
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Daftar sesi presentasi di mana Anda ditugaskan oleh HR sebagai panelist penilai.
          </p>
        </div>

        {assignedSessions.length > 0 && (
          <Badge
            variant="outline"
            className={
              pendingCount > 0
                ? "border-amber-200 bg-amber-50 text-amber-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-700"
            }
          >
            {pendingCount > 0
              ? `${pendingCount} Menunggu Penilaian`
              : "Semua Sesi Sudah Dinilai"}
          </Badge>
        )}
      </div>

      {assignedSessions.length === 0 ? (
        <Card className="border-dashed border-slate-300">
          <CardContent className="py-16 text-center">
            <Presentation className="mx-auto h-10 w-10 text-muted-foreground/50" />
            <p className="mt-3 text-sm font-semibold text-slate-800">
              Belum ada penugasan sebagai panelist.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Sesi presentasi hanya akan muncul di sini apabila HR sudah menugaskan email Anda sebagai panelist.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden border-slate-200 shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3.5">Peserta</th>
                  <th className="px-4 py-3.5">Jenis &amp; Topik</th>
                  <th className="px-4 py-3.5">Tanggal</th>
                  <th className="px-4 py-3.5">Status Anda</th>
                  <th className="px-4 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {assignedSessions.map((s) => {
                  const myAssignment = s.assignments.find(
                    (a) =>
                      (currentEmail &&
                        (a.panelistEmail || "").trim().toLowerCase() === currentEmail) ||
                      (currentName && a.panelistName.trim().toLowerCase() === currentName)
                  );
                  const isSubmitted = myAssignment?.status === "SUBMITTED";

                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-900">{s.participantName}</p>
                        <p className="text-xs text-slate-500">{s.participantDept || "-"}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          variant="outline"
                          className="border-blue-200 bg-blue-50 text-[11px] font-semibold text-blue-800"
                        >
                          {s.presentationType}
                        </Badge>
                        {s.title && (
                          <p className="mt-1 text-xs text-slate-600 line-clamp-1">{s.title}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-700">
                        <p className="whitespace-nowrap">{s.presentationDate}</p>
                        {s.presentationTime && (
                          <p className="text-[11px] text-slate-500 whitespace-nowrap">{s.presentationTime}</p>
                        )}
                        {s.location && (
                          <p className="text-[11px] text-slate-500 line-clamp-1">{s.location}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {isSubmitted ? (
                          <Badge className="bg-emerald-600 text-white text-[11px]">
                            <CheckCircle2 className="mr-1 h-3 w-3" /> Sudah Dinilai
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="border-amber-300 bg-amber-50 text-amber-800 text-[11px]"
                          >
                            <Clock className="mr-1 h-3 w-3" /> Belum Dinilai
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <Button
                          asChild
                          size="sm"
                          variant={isSubmitted ? "outline" : "default"}
                          className={
                            isSubmitted
                              ? "h-8 gap-1.5 text-xs"
                              : "h-8 gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs"
                          }
                        >
                          <Link href={`/panelist-scoring/${s.id}`}>
                            {isSubmitted ? "Lihat Status" : "Isi Form Penilaian"}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
