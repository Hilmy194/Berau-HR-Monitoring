import { requireAdminOrManager } from "@/lib/session";
import { AdminRouteFrame } from "@/components/shell/admin-route-frame";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdminOrManager();
  return <AdminRouteFrame user={session.user}>{children}</AdminRouteFrame>;
}
