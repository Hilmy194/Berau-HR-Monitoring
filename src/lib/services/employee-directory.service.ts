import { prisma } from "@/lib/prisma";
import { ensureBqCellPhoneColumn } from "@/lib/services/bq-employee.service";
import { getSyncedEmployeePhotoNiks, resolveEmployeePhotoUrl } from "@/lib/employee-photos";

type DirectoryRow = {
  personnel_number: string;
  employee_name: string | null;
  office_email: string | null;
  cell_phone: string | null;
  position_name: string | null;
  business_unit: string | null;
  company: string | null;
  direktorat: string | null;
  divisi: string | null;
  department: string | null;
  personnel_area: string | null;
  employee_group: string | null;
  phone: string | null;
  photo_url: string | null;
  join_date: Date | null;
  date_of_birth: Date | null;
  last_promotion_date: Date | null;
  aspiration_completed: boolean;
  strength_completed: boolean;
  weakness_completed: boolean;
  comment_completed: boolean;
  is_critical_position: boolean;
};

/** Lightweight directory read model. Full talent data is loaded only after
 * an employee is opened, keeping list/search navigation responsive. */
export async function listEmployeeDirectory() {
  const hasCellPhone = await ensureBqCellPhoneColumn();
  const cellPhoneExpr = hasCellPhone
    ? `(array_agg(cell_phone ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(cell_phone::text), '') IS NOT NULL AND btrim(cell_phone::text) <> '-'))[1] AS cell_phone`
    : `NULL::text AS cell_phone`;

  const rows = await prisma.$queryRawUnsafe<DirectoryRow[]>(`
    WITH latest_period AS (
      SELECT MAX(data_period) AS max_period FROM bq_raw.p_emps
    ),
    employee AS (
      SELECT btrim(personnel_number) AS personnel_number,
        (array_agg(employee_name ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(employee_name), '') IS NOT NULL))[1] AS employee_name,
        (array_agg(office_email ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(office_email), '') IS NOT NULL))[1] AS office_email,
        ${cellPhoneExpr},
        (array_agg(position_name ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(position_name), '') IS NOT NULL))[1] AS position_name,
        (array_agg(business_unit ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(business_unit), '') IS NOT NULL))[1] AS business_unit,
        (array_agg(company ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(company), '') IS NOT NULL))[1] AS company,
        (array_agg(direktorat ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(direktorat), '') IS NOT NULL))[1] AS direktorat,
        (array_agg(divisi ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(divisi), '') IS NOT NULL))[1] AS divisi,
        (array_agg(department ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(department), '') IS NOT NULL))[1] AS department,
        (array_agg(personnel_area ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(personnel_area), '') IS NOT NULL))[1] AS personnel_area,
        (array_agg(employee_group ORDER BY data_period DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(employee_group), '') IS NOT NULL))[1] AS employee_group,
        COALESCE(
          (array_agg(join_date ORDER BY data_period DESC NULLS LAST) FILTER (WHERE join_date IS NOT NULL))[1],
          (array_agg(hiring_date ORDER BY data_period DESC NULLS LAST) FILTER (WHERE hiring_date IS NOT NULL))[1]
        ) AS join_date,
        (array_agg(date_of_birth ORDER BY data_period DESC NULLS LAST) FILTER (WHERE date_of_birth IS NOT NULL))[1] AS date_of_birth,
        bool_or(upper(btrim(critical_position::text)) = 'YES') AS is_critical_position
      FROM bq_raw.p_emps
      WHERE personnel_number IS NOT NULL AND btrim(personnel_number) <> ''
        AND data_period = (SELECT max_period FROM latest_period)
      GROUP BY btrim(personnel_number)
    ), promotion AS (
      SELECT btrim(personnel_number) AS personnel_number,
        (array_agg(last_promotion_date ORDER BY talent_year DESC NULLS LAST)
          FILTER (WHERE last_promotion_date > DATE '1900-12-31'))[1] AS last_promotion_date
      FROM bq_raw.p_talent_profile
      WHERE personnel_number IS NOT NULL AND btrim(personnel_number) <> ''
      GROUP BY btrim(personnel_number)
    ), talent_completion AS (
      SELECT btrim(personnel_number) AS personnel_number,
        bool_or(NULLIF(btrim(aspiration), '') IS NOT NULL AND btrim(aspiration) <> '-') AS aspiration_completed,
        bool_or(NULLIF(btrim("360_strength"), '') IS NOT NULL AND btrim("360_strength") <> '-') AS strength_completed,
        bool_or(NULLIF(btrim("360_weakness"), '') IS NOT NULL AND btrim("360_weakness") <> '-') AS weakness_completed,
        bool_or(NULLIF(btrim("360_comments"), '') IS NOT NULL AND btrim("360_comments") <> '-') AS comment_completed
      FROM bq_raw.p_talent_profile
      WHERE personnel_number IS NOT NULL AND btrim(personnel_number) <> ''
      GROUP BY btrim(personnel_number)
    )
    SELECT employee.*, promotion.last_promotion_date,
      COALESCE(talent_completion.aspiration_completed, false) AS aspiration_completed,
      COALESCE(talent_completion.strength_completed, false) AS strength_completed,
      COALESCE(talent_completion.weakness_completed, false) AS weakness_completed,
      COALESCE(talent_completion.comment_completed, false) AS comment_completed,
      pr.phone,
      pr."photoUrl" AS photo_url
    FROM employee
    LEFT JOIN promotion USING (personnel_number)
    LEFT JOIN talent_completion USING (personnel_number)
    LEFT JOIN "Profile" pr ON pr."nik" = employee.personnel_number OR pr."id" = employee.personnel_number
    ORDER BY employee.employee_name NULLS LAST, employee.personnel_number
  `);

  const syncedPhotoNiks = getSyncedEmployeePhotoNiks();

  return rows.map((row) => {
    const retirement55Date = row.date_of_birth
      ? new Date(
          row.date_of_birth.getFullYear() + 55,
          row.date_of_birth.getMonth(),
          row.date_of_birth.getDate()
        )
      : null;

    return {
      id: row.personnel_number,
      profileId: row.personnel_number,
      employeeId: row.personnel_number,
      name: clean(row.employee_name) ?? row.personnel_number,
      email: clean(row.office_email) ?? "",
      photoUrl: resolveEmployeePhotoUrl(row.personnel_number, row.photo_url, syncedPhotoNiks),
      nik: row.personnel_number,
      position: clean(row.position_name) ?? "",
      currentPosition: clean(row.position_name) ?? "",
      businessUnit: clean(row.business_unit) ?? clean(row.company) ?? "BERAU COAL",
      directorate: clean(row.direktorat) ?? "",
      division: clean(row.divisi) ?? "",
      department: clean(row.department) ?? "",
      phone: clean(row.cell_phone) ?? clean(row.phone) ?? "-",
      joinDate: row.join_date?.toISOString() ?? null,
      lastPromotionDate: row.last_promotion_date?.toISOString() ?? null,
      employmentStatus: clean(row.employee_group) ?? "",
      workLocation: clean(row.personnel_area) ?? "",
      aspirationCompleted: row.aspiration_completed,
      strengthCompleted: row.strength_completed,
      weaknessCompleted: row.weakness_completed,
      commentCompleted: row.comment_completed,
      isCriticalPosition: Boolean(row.is_critical_position),
      retirement55Date: retirement55Date?.toISOString() ?? null,
      isRetireSoon: computeIsRetireSoon(row.date_of_birth),
    };
  });
}

function computeIsRetireSoon(birthDate: Date | null): boolean {
  if (!birthDate || Number.isNaN(birthDate.getTime())) return false;
  // 55 tahun kurang 6 bulan = 54 tahun 6 bulan sejak tanggal lahir
  const threshold = new Date(
    birthDate.getFullYear() + 55,
    birthDate.getMonth() - 6,
    birthDate.getDate()
  );
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return today >= threshold;
}

function clean(value: string | null) {
  const normalized = value?.trim();
  return normalized && normalized !== "-" ? normalized : null;
}

export type EmployeeDirectoryItem = Awaited<ReturnType<typeof listEmployeeDirectory>>[number];
