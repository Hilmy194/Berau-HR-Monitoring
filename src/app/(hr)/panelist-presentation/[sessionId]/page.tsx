import { notFound, redirect } from "next/navigation";
import { Presentation } from "lucide-react";
import { requireAuth } from "@/lib/session";
import { isRoutePermitted } from "@/lib/menu-catalogue";
import { ModuleHero } from "@/components/admin/hr-module-ui";
import {
  generateSessionAiSummary,
  getPresentationSessionDetail,
} from "@/lib/services/panelist-presentation.service";
import { PresentationSummaryClient } from "@/components/admin/presentation-summary-client";

export const metadata = {
  title: "Summary Penilaian Presentasi - Harmoni",
};

export default async function PresentationSessionSummaryPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const session = await requireAuth();
  if (
    !isRoutePermitted(
      "/panelist-presentation",
      session.user.role,
      session.user.allowedRoutes
    )
  ) {
    redirect("/admin");
  }

  const { sessionId } = await params;
  let detail = await getPresentationSessionDetail(sessionId);
  if (!detail) notFound();

  if (
    detail.submittedCount > 0 &&
    process.env.GEMINI_API_KEY?.trim() &&
    (!detail.aiSummary || detail.aiSummary.modelUsed === "deterministic-fallback")
  ) {
    await generateSessionAiSummary(sessionId).catch(() => null);
    const refreshed = await getPresentationSessionDetail(sessionId);
    if (refreshed) detail = refreshed;
  }

  return (
    <div className="space-y-6">
      <ModuleHero
        eyebrow="Presentation Summary &amp; AI"
        title={`Summary Penilaian — ${detail.participantName}`}
        description={`Rekap rata-rata keseluruhan, rata-rata per kategori pertanyaan, serta ringkasan analisis AI untuk presentasi ${detail.presentationType}.`}
        icon={Presentation}
      />

      <PresentationSummaryClient initialDetail={detail} />
    </div>
  );
}
