import { Calendar } from "lucide-react";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/session";
import { isRoutePermitted } from "@/lib/menu-catalogue";
import { isAdmin } from "@/lib/roles";
import { canAccessWorkspace } from "@/lib/workspace-access";
import { WORKSPACE } from "@/lib/workspaces";
import { ModuleHero } from "@/components/admin/hr-module-ui";
import { DevelopmentProgramCalendar } from "@/components/talent/development-program-calendar";
import { listCadenceScheduleFromDb } from "@/lib/services/development-program-cadence.service";
import { listTrainingCatalog } from "@/lib/services/training-catalog.service";

export const metadata = { title: "Kalender & Katalog Training - Harmoni" };

export default async function LearningTrainingCalendarPage() {
  const session = await requireAuth();
  if (!isRoutePermitted("/learning/training-calendar", session.user.role, session.user.allowedRoutes)) {
    redirect("/admin");
  }

  const [cadenceItems, catalogItems, talentEditor, learningEditor] = await Promise.all([
    listCadenceScheduleFromDb(),
    listTrainingCatalog(),
    canAccessWorkspace(session.user.id, session.user.role, WORKSPACE.TALENT, "EDITOR"),
    canAccessWorkspace(session.user.id, session.user.role, WORKSPACE.LEARNING, "EDITOR"),
  ]);

  const canEditCatalog = isAdmin(session.user.role) || talentEditor || learningEditor;

  return (
    <div className="space-y-6">
      <ModuleHero
        eyebrow="Learning"
        title="Kalender & Katalog Training"
        description="Jadwal terpadu People Capability Cadence (Exclusive & Inclusive DP, Event & Project) dan pengelolaan Katalog Pelatihan resmi."
        icon={Calendar}
      />

      <DevelopmentProgramCalendar
        initialItems={cadenceItems}
        catalogItems={catalogItems}
        canEditCatalog={canEditCatalog}
      />
    </div>
  );
}
