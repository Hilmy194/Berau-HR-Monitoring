import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getIdpDetailForEmployee } from "@/lib/services/idp-detail.service";
import {
  getLeaderSubordinateScope,
  isSubordinateEmployee,
} from "@/lib/services/leader-scope.service";
import { listEmployeeMaster, resolveEmployeeForSession } from "@/lib/services/hr-modules.service";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const name = searchParams.get("name")?.trim();
  if (!name) {
    return NextResponse.json({ error: "Parameter name wajib diisi." }, { status: 400 });
  }

  const leaderScope = await getLeaderSubordinateScope(session.user);
  if (leaderScope.isLeaderScoped) {
    const allEmployees = await listEmployeeMaster();
    const selfEmp = resolveEmployeeForSession(allEmployees, session.user, {
      allowFebriwiadiAlias: true,
    });
    const isSelf =
      selfEmp?.name.trim().toLowerCase() === name.toLowerCase() ||
      session.user.name.trim().toLowerCase() === name.toLowerCase();
    const isSub = isSubordinateEmployee(leaderScope, { name });
    if (!isSelf && !isSub) {
      return NextResponse.json(
        { error: "Anda tidak memiliki akses ke data IDP karyawan ini." },
        { status: 403 }
      );
    }
  }

  try {
    const result = await getIdpDetailForEmployee(name);
    if (!result.employee) {
      return NextResponse.json(
        { error: `Data IDP untuk ${name} tidak ditemukan.` },
        { status: 404 }
      );
    }
    return NextResponse.json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Gagal memuat detail IDP.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
