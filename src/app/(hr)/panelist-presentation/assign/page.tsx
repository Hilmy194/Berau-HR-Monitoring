import { redirect } from "next/navigation";
import { UserPlus } from "lucide-react";
import { requireAuth } from "@/lib/session";
import { isRoutePermitted } from "@/lib/menu-catalogue";
import { ModuleHero } from "@/components/admin/hr-module-ui";
import { PresentationHubView } from "@/components/admin/presentation-hub-view";
import { listPresentationSessions } from "@/lib/services/panelist-presentation.service";
import { listEmployeeMaster } from "@/lib/services/hr-modules.service";

export const metadata = {
  title: "Schedule Presentation - Harmoni",
};

export default async function AssignPanelistPage() {
  const session = await requireAuth();
  if (
    !isRoutePermitted(
      "/panelist-presentation/assign",
      session.user.role,
      session.user.allowedRoutes
    )
  ) {
    redirect("/admin");
  }

  const [sessions, employees] = await Promise.all([
    listPresentationSessions(),
    listEmployeeMaster().catch(() => []),
  ]);

  const employeeOptions = employees.map((e) => ({
    nik: e.employeeId || "",
    name: e.name,
    department: e.department || "",
    position: e.currentPosition || "",
    email: e.email || "",
  }));

  return (
    <div className="space-y-6">
      <ModuleHero
        eyebrow="Presentation &amp; Panelist Evaluation"
        title="Schedule Presentation"
        description="Pilih peserta presentasi dan daftar panelist penilai. Sistem otomatis mengirim notifikasi email ke setiap panelist."
        icon={UserPlus}
      />

      <PresentationHubView
        initialSessions={sessions}
        employees={employeeOptions}
        currentUserName={session.user.name || ""}
        currentUserEmail={session.user.email || ""}
        initialTab="assign"
        lockedMode="ASSIGN"
      />
    </div>
  );
}
