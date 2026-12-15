import { getCurrentProfile } from "@/lib/session";
import { ProfileEditForm } from "@/components/profile/profile-edit-form";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { listEmployeeMaster, resolveEmployeeForSession } from "@/lib/services/hr-modules.service";
import { UserCircle } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "My Profile — Harmoni" };

export default async function ProfileEditPage() {
  const [{ session, profile }, allEmployees] = await Promise.all([
    getCurrentProfile(),
    listEmployeeMaster(),
  ]);
  const employee = resolveEmployeeForSession(allEmployees, session.user);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <UserCircle className="h-5 w-5 text-primary" />
            My Profile
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Data pribadi dan kepegawaian diambil dari data master karyawan. Anda dapat mengunggah atau memperbarui CV dan foto profil secara mandiri.
          </p>
        </div>
        <StatusBadge status={profile.probationStatus} className="text-sm px-3 py-1" />
      </div>

      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
        <CardContent className="p-4 text-sm">
          <p className="text-muted-foreground">
            Informasi pribadi, posisi, departemen, dan kontak darurat dikelola melalui data karyawan (HR / Dakar). Jika terdapat ketidaksesuaian data, silakan hubungi tim HR.
          </p>
        </CardContent>
      </Card>

      <ProfileEditForm
        defaults={{
          name: employee?.name || session.user.name,
          email: employee?.email || session.user.email,
          nik: employee?.employeeId || profile.nik,
          phone: profile.phone,
          address: profile.address,
          birthDate:
            employee?.birthDate ||
            (profile.birthDate ? profile.birthDate.toISOString() : null),
          gender: employee?.gender || profile.gender,
          directorate: employee?.directorate || null,
          division: employee?.division || null,
          department: employee?.department || profile.department,
          position: employee?.currentPosition || profile.position,
          supervisorName: employee?.supervisorName || profile.supervisorName,
          joinDate:
            employee?.joinDate ||
            (profile.joinDate ? profile.joinDate.toISOString() : null),
          workLocation: employee?.workLocation || null,
          cvUrl: profile.cvUrl,
          photoUrl: profile.photoUrl,
          emergencyContactName: profile.emergencyContactName,
          emergencyContactPhone: profile.emergencyContactPhone,
        }}
      />
    </div>
  );
}
