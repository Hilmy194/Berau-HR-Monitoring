import { redirect } from "next/navigation";
import { Presentation } from "lucide-react";
import { requireAuth } from "@/lib/session";
import { isRoutePermitted } from "@/lib/menu-catalogue";
import { ModuleHero } from "@/components/admin/hr-module-ui";
import { PresentationHubView } from "@/components/admin/presentation-hub-view";
import { listPresentationSessions } from "@/lib/services/panelist-presentation.service";
import { listBigQueryEmployeeDirectoryOptions } from "@/lib/services/bq-employee.service";
import {
  getLeaderSubordinateScope,
  isSubordinateEmployee,
} from "@/lib/services/leader-scope.service";

export const metadata = {
  title: "Presentation & Panelist Evaluation - Harmoni",
};

export default async function PresentationPage({
  searchParams,
}: {
  searchParams: Promise<{ evaluateSession?: string; tab?: string }>;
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

  const params = await searchParams;
  const [rawSessions, rawEmployees, leaderScope] = await Promise.all([
    listPresentationSessions(),
    listBigQueryEmployeeDirectoryOptions().catch(() => []),
    getLeaderSubordinateScope(session.user),
  ]);

  const currentEmailLower = (session.user.email || "").toLowerCase().trim();
  const hasAnySubordinates =
    leaderScope.subordinateNiks.size > 0 || leaderScope.subordinateNames.size > 0;
  const sessions =
    leaderScope.isLeaderScoped && hasAnySubordinates
      ? rawSessions.filter(
          (s) =>
            isSubordinateEmployee(leaderScope, {
              nik: s.participantNik,
              name: s.participantName,
            }) ||
            s.assignments.some(
              (p) => (p.panelistEmail || "").toLowerCase().trim() === currentEmailLower
            )
        )
      : rawSessions;

  const employeeOptions =
    leaderScope.isLeaderScoped && hasAnySubordinates
      ? rawEmployees.filter((e) =>
          isSubordinateEmployee(leaderScope, {
            nik: e.nik,
            name: e.name,
          })
        )
      : rawEmployees;

  return (
    <div className="space-y-6">
      <ModuleHero
        eyebrow="Presentation &amp; Panelist Evaluation"
        title="Presentation"
        description="Penugasan panelist dengan notifikasi email, form penilaian presentasi (Coaching, Assessment, Promotion), monitoring rata-rata nilai, dan AI summary per kategori."
        icon={Presentation}
      />

      <PresentationHubView
        initialSessions={sessions}
        employees={employeeOptions}
        currentUserName={session.user.name || ""}
        currentUserEmail={session.user.email || ""}
        initialEvaluateSessionId={params.evaluateSession}
        initialTab={params.tab}
        lockedMode="MONITORING"
      />
    </div>
  );
}
