import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAuth } from "@/lib/session";
import { listAssignedPresentationSessionsForPanelist } from "@/lib/services/panelist-presentation.service";
import { PanelistScoringView } from "@/components/employee/panelist-scoring-view";
import { Button } from "@/components/ui/button";

export const metadata = {
  title: "Form Penilaian Panelist — Harmoni",
};

export default async function PanelistScoringFormPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const [authSession, { sessionId }] = await Promise.all([requireAuth(), params]);
  const assignedSessions = await listAssignedPresentationSessionsForPanelist(
    authSession.user.email,
    authSession.user.name
  );

  const targetSession = assignedSessions.find((s) => s.id === sessionId);
  if (!targetSession) {
    if (assignedSessions.length === 0) {
      redirect("/panelist-scoring");
    }
    notFound();
  }

  return (
    <div className="space-y-5">
      <div>
        <Button asChild variant="outline" size="sm" className="gap-2 bg-white">
          <Link href="/panelist-scoring">
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Daftar Tugas Panelist
          </Link>
        </Button>
      </div>

      <PanelistScoringView
        session={targetSession}
        currentUserName={authSession.user.name || ""}
        currentUserEmail={authSession.user.email || ""}
      />
    </div>
  );
}
