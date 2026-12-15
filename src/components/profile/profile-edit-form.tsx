"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Image as ImageIcon, UserCircle, Briefcase, PhoneCall } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { FileUpload } from "@/components/ui/file-upload";
import { formatDate } from "@/lib/utils";

interface ProfileEditFormProps {
  defaults: {
    name: string;
    email: string;
    nik?: string | null;
    phone?: string | null;
    address?: string | null;
    birthDate?: string | null;
    gender?: string | null;
    directorate?: string | null;
    division?: string | null;
    department?: string | null;
    position?: string | null;
    supervisorName?: string | null;
    joinDate?: string | null;
    workLocation?: string | null;
    cvUrl?: string | null;
    photoUrl?: string | null;
    emergencyContactName?: string | null;
    emergencyContactPhone?: string | null;
  };
}

/**
 * Employee profile view: personal, employment, and emergency contact details
 * are read-only from employee master data (HR / Dakar). Employees can only
 * upload or update their own CV and profile photo via `/api/profile/documents`.
 */
export function ProfileEditForm({ defaults }: ProfileEditFormProps) {
  const router = useRouter();
  const [cvUrl, setCvUrl] = useState<string | null>(defaults.cvUrl ?? null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(defaults.photoUrl ?? null);

  return (
    <div className="space-y-6">
      {/* Personal Information (Read-only) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserCircle className="h-4 w-4" /> Personal Information
          </CardTitle>
          <CardDescription>
            Data pribadi bersumber dari data master karyawan (read-only).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ReadOnlyField label="Full Name" value={defaults.name} />
          <ReadOnlyField label="Email" value={defaults.email} />
          <ReadOnlyField label="NIK" value={defaults.nik} />
          <ReadOnlyField label="Phone Number" value={defaults.phone} />
          <ReadOnlyField
            label="Birth Date"
            value={defaults.birthDate ? formatDate(defaults.birthDate) : null}
          />
          <ReadOnlyField label="Gender" value={formatGender(defaults.gender)} />
          <div className="sm:col-span-2">
            <ReadOnlyField label="Address" value={defaults.address} multiline />
          </div>
        </CardContent>
      </Card>

      {/* Employment Information (Read-only) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Briefcase className="h-4 w-4" /> Employment Information
          </CardTitle>
          <CardDescription>
            Informasi jabatan dan unit kerja dari data master karyawan.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ReadOnlyField label="Directorate" value={defaults.directorate} />
          <ReadOnlyField label="Division" value={defaults.division} />
          <ReadOnlyField label="Department" value={defaults.department} />
          <ReadOnlyField label="Position" value={defaults.position} />
          <ReadOnlyField label="Supervisor Name" value={defaults.supervisorName} />
          <ReadOnlyField
            label="Join Date"
            value={defaults.joinDate ? formatDate(defaults.joinDate) : null}
          />
          {defaults.workLocation && (
            <ReadOnlyField label="Work Location" value={defaults.workLocation} />
          )}
        </CardContent>
      </Card>

      {/* Documents (Self-editable: CV & Photo only) */}
      <Card className="border-primary/25">
        <CardHeader>
          <CardTitle>Documents (CV & Photo)</CardTitle>
          <CardDescription>
            Unggah atau perbarui CV dan foto profil Anda di sini. Perubahan tersimpan otomatis setelah upload.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label className="flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5" /> CV / Resume
            </Label>
            <FileUpload
              endpoint="/api/profile/documents"
              fieldName="kind"
              fieldValue="cv"
              deleteEndpoint="/api/profile/documents?kind=cv"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              label="Upload CV"
              hint="PDF, DOC, or DOCX — max 5 MB"
              currentUrl={cvUrl}
              currentName={cvUrl ? decodeFilename(cvUrl) : undefined}
              onUploaded={(d) => {
                setCvUrl(d.url);
                router.refresh();
              }}
            />
          </div>
          <div className="space-y-2">
            <Label className="flex items-center gap-1.5">
              <ImageIcon className="h-3.5 w-3.5" /> Photo
            </Label>
            <FileUpload
              endpoint="/api/profile/documents"
              fieldName="kind"
              fieldValue="photo"
              deleteEndpoint="/api/profile/documents?kind=photo"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              label="Upload photo"
              hint="JPG, PNG, or WEBP — max 5 MB"
              currentUrl={photoUrl}
              currentName={photoUrl ? decodeFilename(photoUrl) : undefined}
              onUploaded={(d) => {
                setPhotoUrl(d.url);
                router.refresh();
              }}
            />
            {photoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoUrl} alt="Profile" className="h-24 w-24 rounded-lg object-cover border" />
            )}
          </div>
        </CardContent>
      </Card>

      {/* Emergency Contact (Read-only) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PhoneCall className="h-4 w-4" /> Emergency Contact
          </CardTitle>
          <CardDescription>
            Kontak darurat yang tercatat di data HR.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ReadOnlyField label="Contact Name" value={defaults.emergencyContactName} />
          <ReadOnlyField label="Contact Phone" value={defaults.emergencyContactPhone} />
        </CardContent>
      </Card>
    </div>
  );
}

function ReadOnlyField({
  label,
  value,
  multiline = false,
}: {
  label: string;
  value?: string | null;
  multiline?: boolean;
}) {
  const display = value && value.trim() && value.trim() !== "-" ? value.trim() : "—";
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div
        className={`rounded-md border bg-muted/40 px-3 py-2 text-sm text-foreground ${
          multiline ? "min-h-[68px] whitespace-pre-wrap" : "min-h-9 flex items-center"
        }`}
      >
        {display}
      </div>
    </div>
  );
}

function formatGender(value?: string | null): string | null {
  if (!value) return null;
  const upper = value.trim().toUpperCase();
  if (upper === "MALE" || upper === "L" || upper === "LAKI-LAKI") return "Male";
  if (upper === "FEMALE" || upper === "P" || upper === "PEREMPUAN") return "Female";
  return value;
}

/** Best-effort human-readable name from an uploaded file URL. */
function decodeFilename(url: string): string {
  const last = url.split("/").pop() ?? url;
  return last;
}
