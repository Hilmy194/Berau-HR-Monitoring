import { DIRECTORATES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { listBigQueryDevelopmentPrograms } from "./bq-employee.service";
import { listTalentDevelopmentCandidates, rankTalentCandidates } from "./talent-development.service";
import { isMobilityPositionEligible } from "@/lib/position-hierarchy";
import { isTalentRetention } from "@/lib/data/talent-retention-list";

export type ModuleFilters = {
  q?: string;
  directorate?: string;
  division?: string;
  department?: string;
  position?: string;
  employee?: string;
  businessUnit?: string;
  bu?: string;
  status?: string;
  window?: string;
  joinYear?: string;
  dpYear?: string;
  talent?: string;
  limit?: string;
};

export type EmployeeMaster = {
  profileId: string;
  employeeId: string;
  name: string;
  gender?: string;
  email: string;
  currentPosition: string;
  currentLevel: string;
  department: string;
  division: string;
  directorate: string;
  businessUnit: string;
  supervisorName: string;
  joinDate: string;
  birthDate: string | null;
  retirementAge: number | null;
  retirementExtendedUntil: string | null;
  retirementNotes: string | null;
  retirementNewNik?: string | null;
  retirementNewBusinessUnit?: string | null;
  employmentStatus: string;
  lastPromotionDate: string;
  currentPositionDuration: string | null;
  performance: number[];
  patByYear: Partial<Record<"2025" | "2024" | "2023", string>>;
  jobDescription: string;
  workLocation: string;
  aspiration: string;
  currentSkills: string[];
  behavioralSkills: string[];
  certifications: string[];
  projects: string[];
  projectImpact: string;
  supervisorNotes: string;
  assessment: { iq?: number; eq?: number; leadership?: number };
  strength: string[];
  weakness: string[];
  careerHistory: string[];
  developmentPrograms: string[];
  xdpHistory: string[];
  patScore: string | number | null;
  patComment: string;
  successor: string;
  talentClass: string;
  promotionStatus: string;
  nextPromotionPic: string;
};

const POSITION_NAME_FIXES: Record<string, string> = {
  "Mine Plan & Technical Ser": "Mine Plan & Technical Services GM",
  "Operation Support General": "Operation Support General Manager",
  "Mine Operation & Support": "Mine Operation & Support GM",
  "Operation Compliance Mana": "Operation Compliance Manager",
  "Operation HSE & Supp Rel": "Operation HSE & Support Relation GM",
  "Mining Technology Sr Mana": "Mining Technology Senior Manager",
  "Sambarata Mine Operation": "Sambarata Mine Operation Manager",
  "Mid Term Mine Plan Manage": "Mid Term Mine Plan Manager",
  "Operation Support & Relat": "Operation Support & Relation GM",
  "System Compliance & Envir": "System Compliance & Environment GM",
  "Geotechnic & Hydrology Ma": "Geotechnic & Hydrology Manager",
  "Survey & Geospatial Info.": "Survey & Geospatial Information Manager",
  "Binungan Mine Operation A": "Binungan Mine Operation Area 3 Manager",
  "Geology & Exploration Man": "Geology & Exploration Manager",
  "Environment, Mine Closure": "Environment, Mine Closure & DAS Senior Manager",
  "ER & Safety Services Mana": "ER & Safety Services Manager",
  "Quality & Risk Management": "Quality & Risk Management System Manager",
  "Short Term Mine Plan Mana": "Short Term Mine Plan Manager",
  "Land Management And Devel": "Land Management And Development Manager",
  "HSE Certification & Train": "HSE Certification & Training Manager",
  "Gurimbang Mine Operation": "Gurimbang Mine Operation Manager",
  "Occupational Health & Saf": "Occupational Health & Safety GM",
  "Senior Manager Safety & H": "Senior Manager Safety & Health",
  "Technical Services Senior": "Technical Services Senior Manager",
};

export type OrgUnit = {
  directorate: string;
  division: string;
  department: string;
  positions: string[];
};

export type PositionSkill = {
  position: string;
  department: string;
  division: string;
  directorate: string;
  requiredSkills: string[];
  proficiencyLevel: "Basic" | "Intermediate" | "Advanced" | "Expert";
  description: string;
};

export type JobDescription = {
  position: string;
  department: string;
  division: string;
  directorate: string;
  responsibilities: string[];
  requirements: string[];
  relatedSkills: string[];
};

export const DATA_SOURCES = [
  { name: "SAP HR", scope: "Employee master, position, organization, career history", status: "Mocked" },
  { name: "MCU", scope: "Health fit status and HSE medical eligibility", status: "Placeholder" },
  { name: "Payroll", scope: "Grade, job level, payroll-related employee attributes", status: "Placeholder" },
  { name: "Performance", scope: "Performance rating, potential, readiness trend", status: "Mocked via talentData" },
  { name: "LMS", scope: "Training history, certification, learning plan status", status: "Placeholder" },
  { name: "Manual HR Input", scope: "Validation notes, succession decision, panel comments", status: "Placeholder" },
] as const;

const orgUnits: OrgUnit[] = [
  { directorate: "OPERATION & HSE DIRECTORATE", division: "Mining", department: "Mining Operations", positions: ["Mining Operations Manager", "Pit Superintendent", "Production Supervisor", "Mine Operations Officer"] },
  { directorate: "OPERATION & HSE DIRECTORATE", division: "Hauling & CPP", department: "Coal Processing Plant", positions: ["CPP Manager", "Process Plant Superintendent", "CPP Supervisor", "Port & Hauling Coordinator"] },
  { directorate: "OPERATION & HSE DIRECTORATE", division: "Mine Planning", department: "Mine Planning", positions: ["Mine Planning Manager", "Long Term Planning Engineer", "Short Term Planning Engineer", "Survey Superintendent"] },
  { directorate: "OPERATION & HSE DIRECTORATE", division: "Geology & Exploration", department: "Geology", positions: ["Geology Manager", "Resource Geologist", "Grade Control Specialist", "Exploration Officer"] },
  { directorate: "OPERATION & HSE DIRECTORATE", division: "Mining Infrastructure & Project", department: "Engineering Project", positions: ["Engineering Project Manager", "Civil Project Engineer", "Electrical Engineer", "Project Control Specialist"] },
  { directorate: "OPERATION & HSE DIRECTORATE", division: "Safety", department: "HSE", positions: ["HSE Manager", "Safety Superintendent", "Emergency Response Coordinator", "HSE Officer"] },
  { directorate: "OPERATION & HSE DIRECTORATE", division: "Environment", department: "Environment", positions: ["Environment Manager", "Reclamation Specialist", "Water Management Engineer", "Biodiversity Officer"] },
  { directorate: "OPERATION & HSE DIRECTORATE", division: "Hauling & CPP", department: "Hauling & Logistics", positions: ["Logistics Superintendent", "Hauling Supervisor", "Port & Hauling Coordinator", "Road Maintenance Supervisor"] },
  { directorate: "FINANCE DIRECTORATE", division: "Accounting & Control", department: "Finance", positions: ["Finance Business Partner Manager", "Senior Management Accountant", "Budget Analyst", "Internal Audit Specialist"] },
  { directorate: "FINANCE DIRECTORATE", division: "Internal Audit", department: "Internal Audit", positions: ["Internal Audit Manager", "Senior Internal Auditor", "IT Auditor", "Compliance Auditor"] },
  { directorate: "MARKETING DIRECTORATE", division: "Marketing & Sales", department: "Commercial", positions: ["Commercial Manager", "Coal Marketing Specialist", "Customer Contract Officer", "Market Analyst"] },
  { directorate: "LEGAL DIRECTORATE", division: "Legal & Compliance", department: "Legal & Compliance", positions: ["Legal & Compliance Manager", "Senior Legal Counsel", "Compliance Specialist", "Contract Counsel"] },
  { directorate: "HRGS DIRECTORATE", division: "Human Capital", department: "Human Resources", positions: ["HR Manager", "HR Business Partner", "People Development Specialist", "Recruitment Officer"] },
  { directorate: "HRGS DIRECTORATE", division: "Learning & Development", department: "Learning & Development", positions: ["People Development Manager", "Learning Design Specialist", "Technical Trainer", "Assessment Specialist"] },
  { directorate: "HRGS DIRECTORATE", division: "Community Relation", department: "Community Development", positions: ["Community Development Manager", "CSR Specialist", "External Relations Officer"] },
];

const positionSkills: PositionSkill[] = [
  skill("Mining Operations Manager", "Mining Operations", ["Mine production planning", "Fleet productivity", "Contractor management", "HSE leadership", "Cost control"], "Expert", "Memimpin target produksi tambang dengan kontrol keselamatan, biaya, produktivitas alat, dan koordinasi kontraktor."),
  skill("Pit Superintendent", "Mining Operations", ["Pit control", "Daily mine plan execution", "Supervisor coaching", "Dispatch coordination", "Safety inspection"], "Expert", "Mengendalikan operasi pit harian agar sesuai sequence, kualitas batubara, dan target produksi."),
  skill("Production Supervisor", "Mining Operations", ["Shift management", "Equipment allocation", "Coal quality awareness", "Frontline safety", "Problem solving"], "Advanced", "Mengawasi tim shift produksi, alokasi alat, dan eksekusi aktivitas mining harian."),
  skill("Mine Planning Manager", "Mine Planning", ["Long term mine planning", "Reserve optimization", "Scheduling", "Geotechnical awareness", "Stakeholder alignment"], "Expert", "Mengelola rencana tambang jangka menengah-panjang agar selaras dengan cadangan, target produksi, dan keekonomian."),
  skill("Plant Maintenance Manager", "Plant Maintenance", ["Maintenance strategy", "Reliability engineering", "Shutdown planning", "SAP PM", "Safety leadership"], "Expert", "Menjamin availability heavy equipment dan plant melalui strategi maintenance yang terukur."),
  skill("Reliability Engineer", "Plant Maintenance", ["Failure analysis", "RCM", "Condition monitoring", "Maintenance analytics", "Root cause analysis"], "Advanced", "Menganalisis reliability equipment dan mengurangi downtime melalui improvement berbasis data."),
  skill("HSE Manager", "HSE", ["Risk management", "Incident investigation", "Safety culture", "Compliance audit", "Emergency response"], "Expert", "Memimpin sistem manajemen keselamatan, kepatuhan, dan budaya safety operasi tambang."),
  skill("Environment Manager", "Environment", ["Reclamation planning", "Water management", "Environmental compliance", "Biodiversity", "Mine closure"], "Expert", "Mengelola kepatuhan lingkungan, reklamasi, dan pengendalian dampak operasi tambang."),
  skill("Supply Chain Manager", "Supply Chain", ["Strategic sourcing", "Contract management", "Warehouse control", "Vendor performance", "Procurement governance"], "Expert", "Menjamin ketersediaan material, jasa, dan kontrak kritikal untuk operasi tambang."),
  skill("HR Manager", "Human Resources", ["Workforce planning", "Talent management", "Industrial relations", "People analytics", "Coaching"], "Advanced", "Mengelola strategi SDM, hubungan industrial, dan pipeline talent untuk kebutuhan operasi tambang."),
  skill("Finance Business Partner Manager", "Finance", ["Budgeting", "Mine cost analysis", "Financial modeling", "SAP FICO", "Business partnering"], "Advanced", "Mendukung keputusan operasional melalui analisis biaya, budget, dan financial insight."),
  skill("IT Manager", "Information Technology", ["IT service management", "Cybersecurity", "Mining system support", "Data platform", "Vendor management"], "Advanced", "Mengelola layanan teknologi, infrastruktur, dan sistem digital pendukung operasi."),
  skill("Commercial Manager", "Commercial", ["Coal market analysis", "Contract negotiation", "Customer management", "Sales planning", "Pricing strategy"], "Expert", "Mengelola pemasaran batubara, kontrak pelanggan, dan analisis pasar."),
  skill("Community Development Manager", "Community Development", ["Stakeholder engagement", "CSR program design", "Conflict resolution", "Social impact measurement", "Government relations"], "Advanced", "Mengelola hubungan masyarakat, program CSR, dan risiko sosial sekitar area operasi."),
  skill("Mine Production Superintendent", "Mining Operations", ["Mine production planning", "Fleet productivity", "Pit control", "HSE leadership", "Cost control"], "Expert", "Mengendalikan produksi tambang harian dan mingguan agar memenuhi target volume, kualitas, biaya, dan keselamatan."),
  skill("HR Business Partner", "Human Resources", ["Workforce planning", "Talent management", "Industrial relations", "People analytics", "Business partnering"], "Advanced", "Menjadi partner fungsi operasi dalam isu people, organisasi, hubungan industrial, dan pipeline talent."),
  skill("Maintenance Supervisor", "Plant Maintenance", ["Heavy equipment maintenance", "Reliability engineering", "Shutdown planning", "SAP PM", "Root cause analysis"], "Advanced", "Mengawasi pekerjaan maintenance agar availability alat dan plant terjaga."),
  skill("Senior Management Accountant", "Finance", ["Budgeting", "Mine cost analysis", "Financial modeling", "SAP FICO", "Business partnering"], "Advanced", "Mengelola analisis biaya dan budget untuk mendukung keputusan operasional."),
  skill("Senior Safety Officer", "HSE", ["Risk assessment", "Incident investigation", "SMKP", "Safety culture", "Emergency response"], "Advanced", "Memastikan pengendalian risiko kritikal dan kepatuhan keselamatan di area operasi."),
  skill("Senior Mine Geologist", "Geology", ["Geological modeling", "Coal quality", "Resource estimation", "Mine reconciliation", "Grade control"], "Advanced", "Menjaga akurasi model geologi, kualitas batubara, dan rekonsiliasi resource."),
  skill("Procurement Lead", "Supply Chain", ["Strategic sourcing", "Contract management", "Vendor performance", "SAP MM", "Procurement governance"], "Advanced", "Memimpin sourcing, negosiasi, dan performa vendor untuk kebutuhan operasi."),
  skill("Data & Integration Lead", "Information Technology", ["Data architecture", "SAP integration", "Cloud platform", "Cybersecurity", "IT service management"], "Advanced", "Mengelola integrasi data, platform digital, dan reliability layanan IT."),
  skill("Senior Mine Planning Engineer", "Mine Planning", ["Long-term mine planning", "Deswik", "Reserve optimization", "Scheduling", "Economic evaluation"], "Advanced", "Menyusun rencana tambang yang optimal secara sequence, cadangan, dan keekonomian."),
  skill("Community Development Specialist", "Community Development", ["Social mapping", "CSR program design", "Impact measurement", "Stakeholder engagement", "Conflict resolution"], "Advanced", "Menjalankan program community development berbasis pemetaan sosial dan dampak."),
  skill("CPP Shift Supervisor", "Coal Processing Plant", ["Coal handling", "Plant operations", "Quality control", "Shift management", "Frontline safety"], "Advanced", "Mengawasi operasi shift CPP, throughput, kualitas, dan keselamatan proses."),
  skill("Senior Legal Counsel", "Legal & Compliance", ["Mining law", "Contract law", "Compliance", "Corporate governance", "Legal risk management"], "Advanced", "Menangani legal advice, kontrak, perizinan, dan risiko kepatuhan perusahaan."),
  skill("Environmental Engineer", "Environment", ["Mine rehabilitation", "Water management", "Environmental monitoring", "AMDAL", "Environmental compliance"], "Advanced", "Mengelola monitoring lingkungan, reklamasi, dan kepatuhan AMDAL."),
  skill("Learning Design Specialist", "Learning & Development", ["Competency framework", "Learning design", "Assessment", "LMS analytics", "Facilitation"], "Advanced", "Merancang program pembelajaran, assessment, dan pengembangan kompetensi."),
  skill("Hauling Supervisor", "Hauling & Logistics", ["Hauling operations", "Dispatch", "Road maintenance", "Fatigue management", "Frontline safety"], "Advanced", "Mengawasi aktivitas hauling, dispatch, kondisi jalan, dan risiko fatigue."),
  skill("Senior Internal Auditor", "Internal Audit", ["Risk-based audit", "Data analytics", "Internal control", "Fraud assessment", "Audit reporting"], "Advanced", "Menjalankan audit berbasis risiko dan insight kontrol internal."),
  skill("Senior Surveyor", "Mine Survey", ["Mine surveying", "Drone mapping", "Volume reconciliation", "GIS", "Stockpile reconciliation"], "Advanced", "Memastikan data survey, volume, dan mapping tambang akurat."),
  skill("Corporate Communication Lead", "Corporate Affairs", ["Corporate communication", "Crisis communication", "Media relations", "ESG reporting", "Stakeholder messaging"], "Advanced", "Mengelola komunikasi korporat, isu publik, dan narasi ESG."),
  skill("Civil Project Engineer", "Engineering Project", ["Civil engineering", "Project control", "Contractor supervision", "Cost estimation", "HSE construction"], "Advanced", "Mengelola engineering project sipil dari planning, eksekusi, hingga kontrol biaya dan safety."),
  skill("Coal Marketing Specialist", "Commercial", ["Coal market analysis", "Contract negotiation", "Customer management", "Sales planning", "Pricing strategy"], "Advanced", "Menganalisis pasar dan mendukung kontrak penjualan batubara."),
];

const jobDescriptions: JobDescription[] = positionSkills.map((position) => ({
  position: position.position,
  department: position.department,
  division: position.division,
  directorate: position.directorate,
  responsibilities: [
    `Menetapkan target dan prioritas kerja ${position.department} berbasis RKAB, KPI operasi, risiko, dan kepatuhan.`,
    `Mengelola eksekusi aktivitas ${position.position} lintas fungsi agar aman, efisien, dan terdokumentasi.`,
    "Memonitor KPI, melakukan problem solving, dan memastikan corrective action selesai tepat waktu.",
    "Membina successor, mengembangkan kompetensi tim, dan memastikan knowledge transfer untuk posisi kritikal.",
  ],
  requirements: [
    `Penguasaan ${position.requiredSkills.slice(0, 3).join(", ")}.`,
    "Pengalaman di lingkungan coal mining, kontraktor tambang, industri berat, atau fungsi support operasi.",
    "Mampu menggunakan data operasional/keuangan/HSE untuk menyusun rekomendasi keputusan.",
  ],
  relatedSkills: position.requiredSkills,
}));

export async function listEmployeeMaster(personnelNumber?: string): Promise<EmployeeMaster[]> {
  return mapEmployeeMaster(await listTalentDevelopmentCandidates(personnelNumber));
}

export function mapEmployeeMaster(candidates: Awaited<ReturnType<typeof listTalentDevelopmentCandidates>>): EmployeeMaster[] {
  return candidates.map((candidate) => {
    const department = displayValue(candidate.department);
    return {
      profileId: candidate.id,
      employeeId: displayValue(candidate.nik ?? candidate.id),
      name: displayValue(candidate.name),
      gender: displayValue(candidate.gender ?? "Male"),
      email: displayValue(candidate.email),
      currentPosition: displayValue(candidate.currentPosition),
      currentLevel: displayValue(candidate.track.jobLevel),
      department,
      division: displayValue(candidate.track.division),
      directorate: displayValue(candidate.track.directorate),
      businessUnit: displayValue(candidate.businessUnit ?? candidate.track.businessUnit ?? "BERAU COAL"),
      supervisorName: displayValue(candidate.supervisorName),
      joinDate: candidate.joinDate.toISOString(),
      birthDate: candidate.birthDate?.toISOString() ?? null,
      retirementAge: candidate.retirementAge,
      retirementExtendedUntil: candidate.retirementExtendedUntil?.toISOString() ?? null,
      retirementNotes: candidate.retirementNotes,
      retirementNewNik: candidate.retirementNewNik ?? null,
      retirementNewBusinessUnit: candidate.retirementNewBusinessUnit ?? null,
      employmentStatus: displayValue(candidate.track.employmentStatus),
      lastPromotionDate: candidate.track.lastPromotionDate ?? "",
      currentPositionDuration: candidate.track.currentPositionDuration ?? null,
      performance: candidate.track.performance ?? [],
      patByYear: candidate.track.patByYear ?? {},
      jobDescription: displayValue(candidate.track.jobDescription),
      workLocation: displayValue(candidate.track.workLocation),
      aspiration: displayValue(candidate.track.aspiration),
      currentSkills: candidate.track.technical ?? [],
      behavioralSkills: candidate.track.behavioral ?? [],
      certifications: candidate.track.certifications ?? [],
      projects: candidate.track.projects ?? [],
      projectImpact: candidate.track.projectImpact ?? "-",
      supervisorNotes: candidate.track.supervisorNotes ?? "-",
      assessment: candidate.track.assessment ?? {},
      strength: candidate.track.strength ?? [],
      weakness: candidate.track.weakness ?? [],
      careerHistory: candidate.track.careerHistory ?? [],
      developmentPrograms: candidate.track.developmentPrograms ?? [],
      xdpHistory: candidate.track.xdpHistory ?? [],
      patScore: candidate.track.patByYear?.["2025"] ?? (typeof candidate.track.patScore === "number" ? candidate.track.patScore : average(candidate.track.performance ?? [])),
      patComment: displayValue(candidate.track.patComment),
      successor: "Belum ada kandidat",
      talentClass: candidate.track.talentClass ?? "-",
      promotionStatus: normalizePromotionStatus(
        candidate.track.promotionStatus,
        candidate.track.nextPromotionPic,
        candidate.track.promotionStatus ? getPromotionStatus(candidate.track.performance ?? [], candidate.track.potential, candidate.track.readiness) : "-",
      ),
      nextPromotionPic: candidate.track.nextPromotionPic ?? "-",
    };
  });

}

export async function loadEmployeeMasterPopulation() {
  const candidates = await listTalentDevelopmentCandidates();
  return { candidates, employees: mapEmployeeMaster(candidates) };
}

/**
 * Resolves the logged-in user session to the exact matching EmployeeMaster record.
 * Prioritizes combined email+name or exact name matches before falling back to email,
 * because shared site emails (e.g. site HR admin email) can appear on multiple BQ rows.
 */
export function resolveEmployeeForSession<
  T extends {
    email?: string | null;
    name: string;
    employeeId?: string | null;
    profileId?: string | null;
  },
>(
  employees: T[],
  sessionUser: { email?: string | null; name?: string | null; nik?: string | null },
  options?: { allowFebriwiadiAlias?: boolean }
): T | undefined {
  const emailLower = (sessionUser.email || "").toLowerCase().trim();
  const nameLower = (sessionUser.name || "").toLowerCase().trim();
  const nikTrimmed = (sessionUser.nik || "").trim();

  if (nikTrimmed && nikTrimmed !== "-") {
    const byNik = employees.find(
      (e) => e.employeeId === nikTrimmed || e.profileId === nikTrimmed
    );
    if (byNik) return byNik;
  }

  const emailMatches = emailLower
    ? employees.filter((e) => e.email && e.email.toLowerCase().trim() === emailLower)
    : [];

  if (emailMatches.length > 0 && nameLower) {
    const exactBoth = emailMatches.find((e) => e.name.toLowerCase().trim() === nameLower);
    if (exactBoth) return exactBoth;

    const partialBoth = emailMatches.find((e) => {
      const empName = e.name.toLowerCase().trim();
      return empName.includes(nameLower) || nameLower.includes(empName);
    });
    if (partialBoth) return partialBoth;
  }

  if (nameLower) {
    const exactName = employees.find((e) => e.name.toLowerCase().trim() === nameLower);
    if (exactName) return exactName;
  }

  // Only match by email alone when it uniquely identifies a single employee.
  if (emailMatches.length === 1) {
    return emailMatches[0];
  }

  if (
    options?.allowFebriwiadiAlias &&
    (emailLower.includes("febriwiadi") || nameLower.includes("febriwiadi"))
  ) {
    return employees.find((e) => e.name.toLowerCase().includes("febriwiadi"));
  }

  return undefined;
}

export function listOrgUnits() {
  return orgUnits;
}

export function listPositionSkills(filters: ModuleFilters = {}) {
  return positionSkills.filter((row) => matchesOrgFilters(row, filters) && matchesKeyword([row.position, row.department, row.division, row.directorate, row.description, ...row.requiredSkills], filters.q));
}

export function listJobDescriptions(filters: ModuleFilters = {}) {
  return jobDescriptions.filter((row) => matchesOrgFilters(row, filters) && matchesKeyword([row.position, row.department, row.division, row.directorate, ...row.responsibilities, ...row.requirements, ...row.relatedSkills], filters.q));
}

export function getFilterOptions() {
  const orgOptions = uniqueOrgOptions(orgUnits.map(({ directorate, division, department }) => ({ directorate, division, department })));
  return {
    orgOptions,
    directorates: [...DIRECTORATES],
    divisions: uniqueSorted(orgOptions.map((row) => row.division)),
    departments: uniqueSorted(orgOptions.map((row) => row.department)),
  };
}

export async function getEmployeeFilterOptions() {
  const employees = await listEmployeeMaster();
  return employeeFilterOptions(employees);
}

function employeeFilterOptions(employees: EmployeeMaster[]) {
  const orgOptions = uniqueOrgOptions(employees.map(({ directorate, division, department }) => ({ directorate, division, department })));

  return {
    orgOptions,
    directorates: [...DIRECTORATES],
    divisions: uniqueSorted(orgOptions.map((row) => row.division)),
    departments: uniqueSorted(orgOptions.map((row) => row.department)),
    employees: uniqueSorted(employees.map((employee) => employee.name)),
    positions: uniqueSorted(employees.map((employee) => employee.currentPosition)),
    businessUnits: uniqueSorted(employees.map((employee) => employee.businessUnit).filter(Boolean)),
  };
}

type RawBqPromotionApproval = {
  personnel_number: string;
  employee_name: string | null;
  position_name: string | null;
  direktorat: string | null;
  divisi: string | null;
  department: string | null;
  last_promotion_date: Date | string | null;
  start_date_in_current_position: Date | string | null;
  current_status: string | null;
  next_status: string | null;
  to_be_position: string | null;
  to_be_ps_level: string | null;
  promotion_plan_desc: string | null;
  action_date: Date | string | null;
  approval_date: Date | string | null;
  initiator_personnel_number: string | null;
  initiator_employee_name: string | null;
  initiator_position_name: string | null;
  reviewer_comment: string | null;
  submit_reason: string | null;
  three_sixty_comments: string | null;
  three_sixty_strength: string | null;
  three_sixty_weakness: string | null;
  promotion_cycle_year: string | number | null;
};

async function getBqPromotionRows(): Promise<RawBqPromotionApproval[]> {
  try {
    const tableCheck = await prisma.$queryRaw<Array<{ exists: boolean }>>`
      SELECT EXISTS (
        SELECT 1
        FROM information_schema.tables
        WHERE table_schema = 'bq_raw'
          AND table_name = 'p_promotion_approval_status'
      ) AS exists
    `;
    if (!tableCheck[0]?.exists) return [];

    return await prisma.$queryRawUnsafe<RawBqPromotionApproval[]>(`
      SELECT 
        btrim(personnel_number) AS personnel_number,
        employee_name,
        position_name,
        direktorat,
        divisi,
        department,
        last_promotion_date,
        start_date_in_current_position,
        current_status,
        next_status,
        to_be_position,
        to_be_ps_level,
        promotion_plan_desc,
        action_date,
        approval_date,
        initiator_personnel_number,
        initiator_employee_name,
        initiator_position_name,
        reviewer_comment,
        submit_reason,
        "360_comments" AS three_sixty_comments,
        "360_strength" AS three_sixty_strength,
        "360_weakness" AS three_sixty_weakness,
        promotion_cycle_year
      FROM bq_raw.p_promotion_approval_status
      WHERE personnel_number IS NOT NULL AND btrim(personnel_number) <> ''
      ORDER BY action_date DESC NULLS LAST, employee_name ASC
    `);
  } catch (err) {
    console.warn("Could not query bq_raw.p_promotion_approval_status:", err);
    return [];
  }
}

export async function listPromotionEmployees(filters: ModuleFilters = {}) {
  const employees = await listEmployeeMaster();
  const profilesByEmployeeId = new Map(employees.map((employee) => [employee.employeeId.trim(), employee.profileId]));
  const employeeMasterMap = new Map(employees.map((employee) => [employee.employeeId.trim(), employee]));

  // Query 360 review completeness from BigQuery p_talent_profile
  const threeSixtyRows = await prisma.$queryRawUnsafe<{ personnel_number: string; has_360: boolean }[]>(`
    SELECT 
      btrim(personnel_number) AS personnel_number,
      bool_or(
        (NULLIF(btrim("360_comments"), '') IS NOT NULL AND btrim("360_comments") <> '-') OR
        (NULLIF(btrim("360_strength"), '') IS NOT NULL AND btrim("360_strength") <> '-') OR
        (NULLIF(btrim("360_weakness"), '') IS NOT NULL AND btrim("360_weakness") <> '-')
      ) AS has_360
    FROM bq_raw.p_talent_profile
    WHERE talent_year = 2026
    GROUP BY btrim(personnel_number)
  `).catch(() => []);

  const threeSixtyMap = new Map<string, boolean>();
  for (const r of threeSixtyRows) {
    threeSixtyMap.set(r.personnel_number, Boolean(r.has_360));
  }

  // 1. Prioritaskan Live BigQuery / SAP mirror jika ada datanya
  const bqRows = await getBqPromotionRows();
  if (bqRows.length > 0) {
    return bqRows
      .map((row) => {
        const empMaster = employeeMasterMap.get(row.personnel_number);
        const status = (row.current_status || "Submitted").trim();
        const isSubmissionCompleted = Boolean(row.action_date) || (status !== "Eligible (Not Submitted)" && status !== "Draft" && status !== "Rejected" && status !== "Belum Diajukan");
        const isPresentationCompleted = status === "Verified by HROD" || status === "Approved Dir./Bus. Head" || status === "Completed" || status.toLowerCase().includes("approved dir") || status.toLowerCase().includes("verified by hrod");

        const has360InRow = Boolean(
          (row.three_sixty_comments && row.three_sixty_comments.trim() !== "-" && row.three_sixty_comments.trim() !== "") ||
          (row.three_sixty_strength && row.three_sixty_strength.trim() !== "-" && row.three_sixty_strength.trim() !== "") ||
          (row.three_sixty_weakness && row.three_sixty_weakness.trim() !== "-" && row.three_sixty_weakness.trim() !== "")
        );
        const is360Completed = has360InRow || (threeSixtyMap.get(row.personnel_number) ?? Boolean(empMaster?.strength?.length || empMaster?.weakness?.length));

        const lastPromoIso = row.last_promotion_date ? new Date(row.last_promotion_date).toISOString() : (empMaster?.lastPromotionDate ?? "");
        const timeInPosition = row.start_date_in_current_position
          ? calculateYears(new Date(row.start_date_in_current_position).toISOString())
          : (lastPromoIso ? calculateYears(lastPromoIso) : "-");

        return {
          promotionRequestId: `bq-${row.personnel_number}`,
          profileId: profilesByEmployeeId.get(row.personnel_number) ?? null,
          employeeId: row.personnel_number,
          name: row.employee_name || empMaster?.name || "-",
          currentPosition: row.position_name || empMaster?.currentPosition || "-",
          targetPosition: row.to_be_position || null,
          targetLevel: row.to_be_ps_level || null,
          promotionPlanDesc: row.promotion_plan_desc || null,
          directorate: displayValue(row.direktorat || empMaster?.directorate),
          division: displayValue(row.divisi || empMaster?.division),
          department: displayValue(row.department || empMaster?.department),
          lastPromotionDate: lastPromoIso,
          timeInCurrentPosition: timeInPosition,
          nextPromotionPic: [row.next_status, row.initiator_employee_name].map((value) => value?.trim()).filter(Boolean).join(" / ") || "-",
          nextPromotionStatus: row.next_status || null,
          initiatorName: row.initiator_employee_name || null,
          promotionStatus: status,
          isSubmissionCompleted,
          is360Completed,
          isPresentationCompleted,
          supervisorName: row.initiator_employee_name || empMaster?.supervisorName || "-",
          reviewerComment: row.reviewer_comment || row.submit_reason || null,
          source: "BIGQUERY_LIVE" as const,
        };
      })
      .filter((request) => matchesOrgFilters(request, filters)
        && (!filters.employee || request.name === filters.employee)
        && (!filters.status || request.promotionStatus === filters.status)
        && matchesKeyword([
          request.name, request.employeeId, request.currentPosition, request.department,
          request.division, request.directorate, request.promotionStatus, request.targetPosition ?? "",
        ], filters.q));
  }

  // 2. Fallback ke TalentPromotionRequest (upload CSV/Excel lokal jika BQ kosong)
  const requests = await prisma.talentPromotionRequest.findMany({
    orderBy: [{ changedOn: "desc" }, { importedAt: "desc" }, { employeeName: "asc" }],
  });
  if (requests.length > 0) return requests
    .map((request) => {
      const empMaster = employeeMasterMap.get(request.employeeId.trim());
      const is360Completed = threeSixtyMap.get(request.employeeId.trim()) ?? Boolean(empMaster?.strength?.length || empMaster?.weakness?.length);
      const isSubmissionCompleted = request.promotionStatus !== "Eligible (Not Submitted)" && request.promotionStatus !== "Draft" && request.promotionStatus !== "Rejected";
      const isPresentationCompleted = request.promotionStatus === "Verified by HROD" || request.promotionStatus === "Approved Dir./Bus. Head";

      return {
        promotionRequestId: request.id,
        profileId: profilesByEmployeeId.get(request.employeeId.trim()) ?? null,
        employeeId: request.employeeId,
        name: request.employeeName,
        currentPosition: request.positionName,
        directorate: displayValue(request.directorateName),
        division: displayValue(request.divisionName),
        department: displayValue(request.departmentName),
        lastPromotionDate: request.lastPromotionDate?.toISOString() ?? "",
        timeInCurrentPosition: request.yearOfServicePosition === null
          ? (request.lastPromotionDate ? calculateYears(request.lastPromotionDate.toISOString()) : "-")
          : `${Number(request.yearOfServicePosition)} tahun`,
        nextPromotionPic: [request.nextStatus, request.picName].map((value) => value?.trim()).filter(Boolean).join(" / ") || "-",
        promotionStatus: request.promotionStatus,
        isSubmissionCompleted,
        is360Completed,
        isPresentationCompleted,
        supervisorName: empMaster?.supervisorName || "-",
        source: "LEGACY_IMPORT" as const,
      };
    })
    .filter((request) => matchesOrgFilters(request, filters)
      && (!filters.employee || request.name === filters.employee)
      && (!filters.status || request.promotionStatus === filters.status)
      && matchesKeyword([
        request.name, request.employeeId, request.currentPosition, request.department,
        request.division, request.directorate, request.promotionStatus,
      ], filters.q));

  return filterEmployees(employees, filters)
    .filter((employee) => hasPromotionStatus(employee.promotionStatus))
    .filter((employee) => !filters.status || employee.promotionStatus === filters.status)
    .map((employee) => {
      const is360Completed = threeSixtyMap.get(employee.employeeId.trim()) ?? Boolean(employee.strength?.length || employee.weakness?.length);
      const isSubmissionCompleted = employee.promotionStatus !== "Eligible (Not Submitted)" && employee.promotionStatus !== "Rejected";
      const isPresentationCompleted = employee.promotionStatus === "Verified by HROD" || employee.promotionStatus === "Approved Dir./Bus. Head";

      return {
        ...employee,
        timeInCurrentPosition: employee.currentPositionDuration ?? calculateYears(employee.lastPromotionDate),
        isSubmissionCompleted,
        is360Completed,
        isPresentationCompleted,
        source: "INTEGRATED" as const,
      };
    });
}

export async function getPromotionFilterOptions() {
  const rows = await listPromotionEmployees();
  const orgOptions = uniqueOrgOptions(rows.map(({ directorate, division, department }) => ({ directorate, division, department })));
  return {
    orgOptions,
    directorates: uniqueSorted(orgOptions.map((row) => row.directorate)),
    divisions: uniqueSorted(orgOptions.map((row) => row.division)),
    departments: uniqueSorted(orgOptions.map((row) => row.department)),
    employees: uniqueSorted(rows.map((row) => row.name)),
    positions: uniqueSorted(rows.map((row) => row.currentPosition)),
    statuses: uniqueSorted(rows.map((row) => row.promotionStatus)),
  };
}

export async function listRetirementMonitoring(filters: ModuleFilters = {}) {
  const candidates = await listTalentDevelopmentCandidates();
  const employees = filterEmployees(await listEmployeeMaster(), filters);
  const includeAll = filters.window === "all";
  const birthDates = new Map(candidates.map((candidate, index) => [
    candidate.id,
    candidate.birthDate ?? estimateBirthDate(candidate.yearsOfService, index),
  ]));

  return employees
    .map((employee) => {
      const birthDate = birthDates.get(employee.profileId) ?? estimateBirthDate(12, 0);
      const currentAge = calculateAge(birthDate);
      const contractualRetirementAge = employee.retirementAge ?? 55;
      const defaultRetirementDate = addYears(birthDate, contractualRetirementAge);
      const isExtended = Boolean(employee.retirementExtendedUntil);
      const effectiveRetirementDate = isExtended
        ? new Date(employee.retirementExtendedUntil!)
        : defaultRetirementDate;
      const remainingDays = daysUntil(effectiveRetirementDate);
      const defaultRemainingDays = daysUntil(defaultRetirementDate);
      const yearsToRetirement = Number((remainingDays / 365).toFixed(1));
      return {
        ...employee,
        birthDate: birthDate.toISOString(),
        currentAge,
        retirementAge: contractualRetirementAge,
        defaultRetirementDate: defaultRetirementDate.toISOString(),
        retirementDate: effectiveRetirementDate.toISOString(),
        extensionStatus: isExtended ? "Extended" : "Default",
        remainingDays,
        yearsToRetirement,
        monitoringWindow: "Default list: 5 tahun mendekati pensiun; status warning dimulai 2 tahun menjelang pensiun",
        remainingTime: formatRemainingTime(remainingDays),
        retirementStatus: getRetirementStatus(remainingDays),
        defaultRetirementPassed: defaultRemainingDays < 0,
        isExtended,
        businessUnit: employee.businessUnit ?? "BERAU COAL",
        retirementNewNik: employee.retirementNewNik ?? null,
        retirementNewBusinessUnit: employee.retirementNewBusinessUnit ?? null,
      };
    })
    .filter((employee) => {
      // Aturan masa pensiun:
      // 1. Karyawan yang tanggal pensiun efektifnya sudah berlalu (remainingDays < 0),
      //    baik pensiun normal maupun perpanjangan kontrak yang sudah habis/lewat lagi,
      //    maka di-take out (tidak ditampilkan).
      if (employee.remainingDays < 0) {
        return false;
      }

      // 2. Jika user sedang mencari (filters.q terisi) atau memfilter nama/posisi spesifik,
      //    tampilkan hasil pencarian karyawan tersebut tanpa dibatasi batas 5 tahun.
      const isExplicitSearch = Boolean(filters.q?.trim() || filters.position || filters.employee);
      if (isExplicitSearch) {
        return true;
      }

      return includeAll || employee.yearsToRetirement <= 5;
    })
    .filter((employee) => {
      const selectedBu = filters.businessUnit ?? filters.bu;
      if (selectedBu && selectedBu !== "ALL") {
        const buUpper = selectedBu.toUpperCase();
        const empBuUpper = (employee.businessUnit || "").toUpperCase();
        if (buUpper === "MTL" || buUpper === "MUTIARA TANJUNG LESTARI") {
          if (!empBuUpper.includes("MUTIARA TANJUNG LESTARI") && !empBuUpper.includes("MTL")) return false;
        } else if (buUpper === "BERAU COAL" || buUpper === "BC") {
          if (!empBuUpper.includes("BERAU COAL")) return false;
        } else if (buUpper === "OTHER") {
          if (empBuUpper.includes("BERAU COAL") || empBuUpper.includes("MUTIARA TANJUNG LESTARI") || empBuUpper.includes("MTL")) return false;
        } else if (empBuUpper !== buUpper) {
          return false;
        }
      }
      if (!filters.q?.trim()) return true;
      const q = filters.q.trim().toLowerCase();
      return (
        matchesKeyword([employee.name, employee.currentPosition, employee.directorate, employee.employeeId, employee.businessUnit], q) ||
        (employee.businessUnit && employee.businessUnit.toLowerCase().includes(q)) ||
        (employee.retirementNewNik && employee.retirementNewNik.toLowerCase().includes(q)) ||
        (employee.retirementNewBusinessUnit && employee.retirementNewBusinessUnit.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => new Date(a.retirementDate).getTime() - new Date(b.retirementDate).getTime() || a.name.localeCompare(b.name));
}

export async function listDevelopmentProgramEmployees(filters: ModuleFilters = {}) {
  const employees = filterEmployees(await listEmployeeMaster(), filters);
  return developmentProgramRows(employees);
}

async function developmentProgramRows(employees: EmployeeMaster[]) {
  const programs = await listBigQueryDevelopmentPrograms();
  const programsByEmployee = new Map<string, typeof programs>();
  for (const program of programs) {
    const employeePrograms = programsByEmployee.get(program.personnelNumber) ?? [];
    employeePrograms.push(program);
    programsByEmployee.set(program.personnelNumber, employeePrograms);
  }

  return employees.flatMap((employee) => {
    let joinYear: number | null = null;
    if (employee.joinDate) {
      const parsed = new Date(employee.joinDate).getFullYear();
      if (!isNaN(parsed) && parsed > 1950) {
        joinYear = parsed;
      }
    }

    return (programsByEmployee.get(employee.employeeId.trim()) ?? []).map((program) => ({
      profileId: employee.profileId,
      employeeName: employee.name,
      currentPosition: employee.currentPosition,
      directorate: employee.directorate,
      division: employee.division,
      department: employee.department,
      positionAtDp: program.positionAtDp ?? employee.currentPosition,
      directorateAtDp: program.directorateAtDp ?? employee.directorate,
      divisionAtDp: program.divisionAtDp ?? employee.division,
      departmentAtDp: program.departmentAtDp ?? employee.department,
      orgSnapshotPeriod: program.orgSnapshotPeriod,
      lastPromotionDate: employee.lastPromotionDate,
      timeInCurrentPosition: employee.currentPositionDuration ?? calculateYears(employee.lastPromotionDate),
      developmentProgramType: "DP History",
      programName: program.programName,
      programBatch: program.programBatch,
      year: program.year,
      finalScore: program.finalScore,
      finalRating: program.finalRating,
      joinYear,
    }));
  });
}

export async function getDevelopmentProgramPageData(filters: ModuleFilters = {}) {
  const employees = await listEmployeeMaster();
  const allRows = await developmentProgramRows(employees);

  const joinYears = Array.from(
    new Set(allRows.map((r) => r.joinYear).filter((y): y is number => typeof y === "number" && !isNaN(y)))
  )
    .sort((a, b) => b - a)
    .map(String);

  const dpYears = Array.from(
    new Set(allRows.map((r) => r.year).filter((y): y is number => typeof y === "number" && !isNaN(y)))
  )
    .sort((a, b) => b - a)
    .map(String);

  let filteredRows = await developmentProgramRows(filterEmployees(employees, filters));

  if (filters.joinYear && filters.joinYear !== "" && filters.joinYear !== "ALL") {
    filteredRows = filteredRows.filter((r) => String(r.joinYear) === String(filters.joinYear));
  }

  if (filters.dpYear && filters.dpYear !== "" && filters.dpYear !== "ALL") {
    filteredRows = filteredRows.filter((r) => String(r.year) === String(filters.dpYear));
  }

  return {
    rows: filteredRows,
    options: {
      ...employeeFilterOptions(employees),
      joinYears,
      dpYears,
    },
  };
}

export async function listRotationRecommendations(
  targetPosition = "Mining Operations Manager",
  filters: ModuleFilters = {},
  providedCandidates?: Awaited<ReturnType<typeof listTalentDevelopmentCandidates>>,
) {
  const candidates = providedCandidates ?? await listTalentDevelopmentCandidates();
  const ranked = rankTalentCandidates(candidates, targetPosition);
  const employees = mapEmployeeMaster(candidates);
  const targetSkills = getRequiredSkills(targetPosition);
  const targetJob = jobDescriptions.find((row) => row.position === targetPosition);
  const rows = ranked.map((candidate) => {
    const employee = employees.find((item) => item.profileId === candidate.id);
    const currentSkills = candidate.track.technical ?? [];
    const matchedSkills = targetSkills.filter((required) => currentSkills.some((current) => skillMatches(current, required)));
    const fallbackMatched = matchedSkills.length ? matchedSkills : currentSkills.slice(0, 3);
    const missingSkills = targetSkills.filter((required) => !fallbackMatched.some((matched) => skillMatches(matched, required))).slice(0, 4);
    return {
      profileId: candidate.id,
      targetPosition,
      candidateName: candidate.name,
      currentPosition: displayValue(candidate.currentPosition),
      directorate: employee?.directorate ?? resolveOrgUnit(candidate.department ?? "", candidate.currentPosition ?? "").directorate,
      division: employee?.division ?? resolveOrgUnit(candidate.department ?? "", candidate.currentPosition ?? "").division,
      department: displayValue(candidate.department),
      matchedSkills: fallbackMatched,
      missingSkills,
      developmentNeed: missingSkills.length ? `IDP: ${missingSkills.slice(0, 2).join(", ")}` : "Maintain readiness melalui stretch assignment",
      matchScore: candidate.matchScore,
      recommendationNote: candidate.readiness === "Ready now"
        ? `Kandidat kuat untuk ${targetPosition}; validasi dengan JD: ${targetJob?.responsibilities[0] ?? "role scope"}.`
        : `Kandidat potensial; tutup gap ${missingSkills[0] ?? "scope posisi"} sebelum mobility.`,
    };
  }).filter((row) => {
    const eligibility = isMobilityPositionEligible({ currentPosition: row.currentPosition, targetPosition });
    if (!eligibility.eligible) return false;
    return filterEmployees([{
    profileId: row.profileId,
    employeeId: row.profileId,
    name: row.candidateName,
    email: "-",
    currentPosition: row.currentPosition,
    currentLevel: "",
    department: row.department,
    division: row.division,
    directorate: row.directorate,
    businessUnit: "BERAU COAL",
    supervisorName: "-",
    joinDate: "",
    birthDate: null,
    retirementAge: null,
    retirementExtendedUntil: null,
    retirementNotes: null,
    employmentStatus: "",
    lastPromotionDate: "",
    currentPositionDuration: null,
    performance: [],
    patByYear: {},
    jobDescription: "-",
    workLocation: "-",
    aspiration: "-",
    currentSkills: [],
    behavioralSkills: [],
    certifications: [],
    projects: [],
    projectImpact: "-",
    supervisorNotes: "-",
    assessment: {},
    careerHistory: [],
    strength: [],
    weakness: [],
    developmentPrograms: [],
    xdpHistory: [],
    patScore: null,
    patComment: "-",
    successor: "",
    talentClass: "",
    promotionStatus: "Pending",
    nextPromotionPic: "-",
  }], filters).length > 0;
  });

  if (filters.limit && filters.limit !== "all") {
    return rows.slice(0, Number(filters.limit) || 30);
  }
  return rows;
}

export async function listSkillGapEmployees(filters: ModuleFilters = {}) {
  const employees = filterEmployees(await listEmployeeMaster(), filters);
  return employees
    .map((employee) => buildGapRow(employee, employee.currentPosition))
    .sort((a, b) => b.skillGap.length - a.skillGap.length || a.employeeName.localeCompare(b.employeeName));
}

export async function listLearningRecommendations(filters: ModuleFilters = {}) {
  const employees = filterEmployees(await listEmployeeMaster(), filters);
  // Jika ada filter, tampilkan seluruh karyawan hasil filter.
  // Jika tanpa filter, ambil sampel representatif 50 karyawan aktif pertama dari database.
  const hasFilter = Boolean(filters.businessUnit || filters.bu || filters.employee || filters.department || filters.division || filters.directorate || filters.q);
  const activeEmployees = hasFilter ? employees : employees.slice(0, 50);

  return activeEmployees.map((employee, index) => {
    const promotionTarget = getPromotionTarget(employee.currentPosition);
    const currentGap = buildGapRow(employee, employee.currentPosition);
    const promotionGap = buildGapRow(employee, promotionTarget);
    const primaryGap = promotionGap.skillGap[0] ?? currentGap.skillGap[0] ?? "Leadership impact";
    return {
      profileId: employee.profileId,
      employeeName: employee.name,
      currentPosition: employee.currentPosition,
      targetPosition: promotionTarget,
      directorate: employee.directorate,
      division: employee.division,
      department: employee.department,
      currentPositionGap: currentGap.skillGap.length ? currentGap.skillGap.join(", ") : "No critical gap",
      promotionGap: promotionGap.skillGap.length ? promotionGap.skillGap.join(", ") : "Ready for promotion validation",
      recommendationType: ["Coaching", "Mentoring", "Training", "Certification", "Project Assignment"][index % 5],
      recommendationName: recommendationFor(primaryGap, index),
      projectOjtPlan: projectOjtFor(primaryGap, employee.currentPosition, promotionTarget),
      coachingPlan: coachingFor(primaryGap, employee.currentPosition),
      certificationPlan: certificationFor(primaryGap, employee.currentPosition),
      successMetric: successMetricFor(primaryGap),
      timeline: index % 2 === 0 ? "90 hari" : "6 bulan",
      priority: index % 4 === 0 ? "High" : index % 4 === 1 ? "Medium" : "Low",
      // Generated recommendations are proposals, not progress evidence. They
      // stay NOT_STARTED until a Learning editor explicitly updates them.
      projectStatus: "Not Started",
      coachingStatus: "Not Started",
      certificationStatus: "Not Started",
      status: "Not Started",
    };
  });
}

export interface CoachingGovernanceSession {
  id: string;
  profileId: string;
  coachName: string;
  coachingDate: string;
  sessionNumber: number;
  totalSessions: number;
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
  goals: string;
  discussionNotes: string;
  resultOutcome: string;
  followUpAction: string;
  isDbRecord: boolean;
}

export interface CoachingCycle {
  id: string;
  cycleNumber: number;
  title: string;
  coachName: string;
  totalSessions: number;
  completedSessions: number;
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
  sessions: CoachingGovernanceSession[];
}

export interface CoachingGovernanceRow {
  id: string;
  profileId: string;
  employeeId?: string;
  employeeName: string;
  email?: string;
  currentPosition: string;
  directorate: string;
  division: string;
  department: string;
  coach: string;
  progress: string;
  completedSessions: number;
  totalSessions: number;
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
  latestSessionDate?: string;
  sessions: CoachingGovernanceSession[];
  cycles: CoachingCycle[];
}

export function groupSessionsIntoCycles(sessions: CoachingGovernanceSession[]): CoachingCycle[] {
  if (!sessions || sessions.length === 0) return [];

  // Sort sessions chronologically and by sessionNumber
  const sorted = [...sessions].sort((a, b) => {
    const dateDiff = new Date(a.coachingDate).getTime() - new Date(b.coachingDate).getTime();
    if (dateDiff !== 0) return dateDiff;
    return a.sessionNumber - b.sessionNumber;
  });

  const cycles: CoachingCycle[] = [];
  let currentCycleSessions: CoachingGovernanceSession[] = [];
  let currentCycleTitle = "";
  let currentCoach = "";

  for (let i = 0; i < sorted.length; i++) {
    const s = sorted[i];
    const prev = sorted[i - 1];

    const tagMatch = s.goals.match(/^\[(.*?)\]/);
    const sessionProgram = tagMatch ? tagMatch[1].trim() : "";

    const prevTagMatch = prev?.goals.match(/^\[(.*?)\]/);
    const prevProgram = prevTagMatch ? prevTagMatch[1].trim() : "";

    let startsNewCycle = false;
    if (i === 0) {
      startsNewCycle = true;
    } else if (sessionProgram && prevProgram && sessionProgram !== prevProgram) {
      startsNewCycle = true;
    } else if (s.sessionNumber === 1 && prev && prev.sessionNumber >= 1) {
      startsNewCycle = true;
    } else if (s.coachName && prev && prev.coachName && s.coachName !== prev.coachName) {
      startsNewCycle = true;
    }

    if (startsNewCycle && currentCycleSessions.length > 0) {
      const cycleNum = cycles.length + 1;
      const completed = currentCycleSessions.filter((x) => x.status === "COMPLETED").length;
      const total = currentCycleSessions[currentCycleSessions.length - 1]?.totalSessions || currentCycleSessions.length;
      const cycleStatus: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" =
        completed === total && total > 0
          ? "COMPLETED"
          : completed === 0 && currentCycleSessions.every((x) => x.status === "NOT_STARTED")
          ? "NOT_STARTED"
          : "IN_PROGRESS";

      cycles.push({
        id: `cycle-${cycleNum}`,
        cycleNumber: cycleNum,
        title: currentCycleTitle || `Siklus ${cycleNum}: Coaching bersama ${currentCoach || "Coach"}`,
        coachName: currentCoach,
        totalSessions: total,
        completedSessions: completed,
        status: cycleStatus,
        sessions: [...currentCycleSessions],
      });

      currentCycleSessions = [];
      currentCycleTitle = "";
      currentCoach = "";
    }

    currentCycleSessions.push(s);
    currentCoach = s.coachName || currentCoach;
    if (sessionProgram) {
      currentCycleTitle = sessionProgram;
    } else if (!currentCycleTitle) {
      currentCycleTitle = `Siklus ${cycles.length + 1}: Coaching bersama ${s.coachName || "Coach"}`;
    }
  }

  if (currentCycleSessions.length > 0) {
    const cycleNum = cycles.length + 1;
    const completed = currentCycleSessions.filter((x) => x.status === "COMPLETED").length;
    const total = currentCycleSessions[currentCycleSessions.length - 1]?.totalSessions || currentCycleSessions.length;
    const cycleStatus: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" =
      completed === total && total > 0
        ? "COMPLETED"
        : completed === 0 && currentCycleSessions.every((x) => x.status === "NOT_STARTED")
        ? "NOT_STARTED"
        : "IN_PROGRESS";

    cycles.push({
      id: `cycle-${cycleNum}`,
      cycleNumber: cycleNum,
      title: currentCycleTitle || `Siklus ${cycleNum}: Coaching bersama ${currentCoach || "Coach"}`,
      coachName: currentCoach,
      totalSessions: total,
      completedSessions: completed,
      status: cycleStatus,
      sessions: [...currentCycleSessions],
    });
  }

  return cycles;
}

export async function listCoachingGovernance(filters: ModuleFilters = {}): Promise<CoachingGovernanceRow[]> {
  const [dbRecords, allMasterEmployees] = await Promise.all([
    prisma.coachingRecord.findMany({
      include: {
        profile: {
          include: { user: true },
        },
      },
      orderBy: [
        { coachingDate: "asc" },
        { sessionNumber: "asc" },
      ],
    }),
    listEmployeeMaster(),
  ]);

  // Group DB records by profileId, user email, and user name
  const dbRecordsByProfileId = new Map<string, typeof dbRecords>();
  const dbRecordsByEmail = new Map<string, typeof dbRecords>();
  const dbRecordsByName = new Map<string, typeof dbRecords>();

  for (const rec of dbRecords) {
    if (!dbRecordsByProfileId.has(rec.profileId)) {
      dbRecordsByProfileId.set(rec.profileId, []);
    }
    dbRecordsByProfileId.get(rec.profileId)!.push(rec);

    const email = rec.profile?.user?.email?.toLowerCase();
    if (email) {
      if (!dbRecordsByEmail.has(email)) dbRecordsByEmail.set(email, []);
      dbRecordsByEmail.get(email)!.push(rec);
    }

    const name = rec.profile?.user?.name?.toLowerCase();
    if (name) {
      if (!dbRecordsByName.has(name)) dbRecordsByName.set(name, []);
      dbRecordsByName.get(name)!.push(rec);
    }
  }

  // Also include profiles from DB that might not be in EmployeeMaster (e.g. probation new hires)
  const masterMap = new Map<string, (typeof allMasterEmployees)[0]>();
  for (const emp of allMasterEmployees) {
    masterMap.set(emp.profileId, emp);
    if (emp.email) masterMap.set(emp.email.toLowerCase(), emp);
    if (emp.name) masterMap.set(emp.name.toLowerCase(), emp);
  }

  const combinedEmployees = [...allMasterEmployees];
  for (const rec of dbRecords) {
    const prof = rec.profile;
    if (!prof) continue;
    const exists =
      masterMap.has(prof.id) ||
      (prof.user?.email && masterMap.has(prof.user.email.toLowerCase())) ||
      (prof.user?.name && masterMap.has(prof.user.name.toLowerCase()));
    if (!exists) {
      const extraEmp = {
        profileId: prof.id,
        employeeId: prof.nik || prof.id,
        name: prof.user.name || "Employee",
        email: prof.user.email || "",
        currentPosition: prof.position || "Employee",
        currentLevel: "Staff",
        department: prof.department || "Operations",
        division: "Operations",
        directorate: "OPERATION & HSE DIRECTORATE",
        supervisorName: prof.supervisorName || "Atasan Langsung",
        joinDate: new Date().toISOString(),
        birthDate: null,
        retirementAge: 55,
        retirementExtendedUntil: null,
        retirementNotes: null,
        employmentStatus: "Permanent",
        lastPromotionDate: "",
        currentPositionDuration: null,
        performance: [],
        patByYear: {},
        jobDescription: "-",
        workLocation: "Site Berau",
        aspiration: "-",
        currentSkills: [],
        behavioralSkills: [],
        certifications: [],
        projects: [],
        projectImpact: "-",
        supervisorNotes: "-",
        assessment: {},
      };
      combinedEmployees.unshift(extraEmp as any);
      masterMap.set(prof.id, extraEmp as any);
    }
  }

  const employees = filterEmployees(combinedEmployees, filters);

  const rows: CoachingGovernanceRow[] = employees.map((employee, empIndex) => {
    let records = dbRecordsByProfileId.get(employee.profileId);
    if (!records && employee.email) {
      records = dbRecordsByEmail.get(employee.email.toLowerCase());
    }
    if (!records && employee.name) {
      records = dbRecordsByName.get(employee.name.toLowerCase());
    }

    let sessions: CoachingGovernanceSession[] = [];
    if (records && records.length > 0) {
      sessions = records.map((r) => ({
        id: r.id,
        profileId: r.profileId,
        coachName: r.coachName,
        coachingDate: r.coachingDate.toISOString(),
        sessionNumber: r.sessionNumber,
        totalSessions: r.totalSessions,
        status: (r.status as "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED") || "IN_PROGRESS",
        goals: r.goals,
        discussionNotes: r.discussionNotes,
        resultOutcome: r.resultOutcome,
        followUpAction: r.followUpAction,
        isDbRecord: true,
      }));
      sessions.sort((a, b) => {
        const diff = new Date(a.coachingDate).getTime() - new Date(b.coachingDate).getTime();
        if (diff !== 0) return diff;
        return a.sessionNumber - b.sessionNumber;
      });
    }

    const cycles = groupSessionsIntoCycles(sessions);
    const hasSessions = sessions.length > 0;
    const latestCycle = cycles.length > 0 ? cycles[cycles.length - 1] : null;

    // Overall status from latest active cycle or completed if all completed
    const overallStatus: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" = !hasSessions
      ? "NOT_STARTED"
      : latestCycle
      ? latestCycle.status
      : "NOT_STARTED";

    const completedSessions = latestCycle ? latestCycle.completedSessions : 0;
    const totalSessions = latestCycle ? latestCycle.totalSessions : 0;
    const coach = latestCycle ? latestCycle.coachName || "-" : "-";

    // Progress text
    let progress = "-";
    if (latestCycle) {
      const activeOrLatestSession =
        latestCycle.sessions.find((s) => s.status === "IN_PROGRESS") ||
        latestCycle.sessions[latestCycle.sessions.length - 1];
      const sessionNum = activeOrLatestSession ? activeOrLatestSession.sessionNumber : 1;

      if (cycles.length > 1) {
        progress = `Siklus ${latestCycle.cycleNumber} (Sesi ${sessionNum} dari ${latestCycle.totalSessions})`;
      } else {
        progress = `Pertemuan ${sessionNum} dari ${latestCycle.totalSessions}`;
      }
    }

    return {
      id: `${employee.profileId}-coaching`,
      profileId: employee.profileId,
      employeeId: employee.employeeId,
      employeeName: employee.name,
      email: employee.email,
      currentPosition: employee.currentPosition,
      directorate: employee.directorate,
      division: employee.division,
      department: employee.department,
      coach,
      progress,
      completedSessions,
      totalSessions,
      status: overallStatus,
      latestSessionDate: sessions[sessions.length - 1]?.coachingDate,
      sessions,
      cycles,
    };
  });

  if (filters.q) {
    return rows.filter((row) =>
      matchesKeyword([
        row.employeeName,
        row.currentPosition,
        row.directorate,
        row.division,
        row.department,
        row.coach,
        ...row.sessions.flatMap((s) => [s.goals, s.discussionNotes, s.resultOutcome, s.followUpAction, s.coachName]),
      ], filters.q)
    );
  }

  return rows;
}

export async function listLearningAlignment(filters: ModuleFilters = {}) {
  const recommendations = await listLearningRecommendations(filters);
  return recommendations.map((item, index) => ({
    profileId: item.profileId,
    employeeName: item.employeeName,
    currentPosition: item.currentPosition,
    directorate: item.directorate,
    division: item.division,
    department: item.department,
    competencyGap: item.promotionGap !== "Ready for promotion validation" ? item.promotionGap : item.currentPositionGap,
    trainingProgram: item.certificationPlan.replace("10% Certification/Formal: ", ""),
    learningProvider: index % 3 === 0 ? "Internal Academy" : index % 3 === 1 ? "External Certification Body" : "LMS Self-paced",
    linkedIdp: item.recommendationName,
    improvementMetric: item.successMetric,
    status: index % 3 === 0 ? "Mapped" : index % 3 === 1 ? "In Progress" : "Pending Enrollment",
  }));
}

export async function listCareerEvolution(filters: ModuleFilters = {}) {
  const employees = filterEmployees(await listEmployeeMaster(), filters);
  return employees.slice(0, 12).map((employee, index) => {
    const promotionTarget = getPromotionTarget(employee.currentPosition);
    return {
      profileId: employee.profileId,
      employeeName: employee.name,
      currentPosition: employee.currentPosition,
      targetPosition: promotionTarget,
      directorate: employee.directorate,
      division: employee.division,
      department: employee.department,
      joinDate: employee.joinDate,
      lastPromotionDate: employee.lastPromotionDate,
      nextMilestone: index % 3 === 0 ? "Complete OJT project" : index % 3 === 1 ? "Close coaching action items" : "Finish formal certification",
      futureGrowthPath: `${employee.currentPosition} → ${promotionTarget}`,
      readiness: index % 4 === 0 ? "Ready with development" : index % 4 === 1 ? "Long-term pipeline" : "Ready for validation",
    };
  });
}

export function hasActiveFilters(filters: ModuleFilters) {
  return Boolean(filters.q || filters.businessUnit || filters.bu || filters.employee || filters.position || filters.department || filters.division || filters.directorate);
}

function skill(position: string, department: string, requiredSkills: string[], proficiencyLevel: PositionSkill["proficiencyLevel"], description: string): PositionSkill {
  const unit = resolveOrgUnit(department, position);
  return { position, department, division: unit.division, directorate: unit.directorate, requiredSkills, proficiencyLevel, description };
}

function buildGapRow(employee: EmployeeMaster, targetPosition: string) {
  const requiredSkills = getRequiredSkills(targetPosition);
  const jobDescription = getJobDescription(targetPosition);
  const currentSkills = employee.currentSkills;
  const skillGap = requiredSkills.filter((required) => !currentSkills.some((current) => skillMatches(current, required))).slice(0, 4);
  const priorityImprovement = skillGap[0] ?? employee.weakness[0] ?? "Maintain critical role capability";
  return {
    profileId: employee.profileId,
    employeeName: employee.name,
    employeeSummary: `${employee.currentPosition} di ${employee.department} dengan masa kerja ${calculateYears(employee.joinDate)} dan masa posisi ${employee.currentPositionDuration ?? calculateYears(employee.lastPromotionDate)}. Histori: ${employee.careerHistory.slice(0, 2).join(" -> ") || "career history belum lengkap"}.`,
    currentPosition: employee.currentPosition,
    targetPosition,
    directorate: employee.directorate,
    division: employee.division,
    department: employee.department,
    requiredSkills,
    jobDescription,
    currentSkills,
    strength: employee.strength,
    weakness: employee.weakness,
    skillGap,
    aiGapAnalysis: buildAiGapAnalysis(employee, requiredSkills, skillGap, jobDescription),
    priorityImprovement,
    recommendedAction: recommendationFor(priorityImprovement, employee.name.length),
    actionPlan70: projectOjtFor(priorityImprovement, employee.currentPosition, targetPosition),
    actionPlan20: coachingFor(priorityImprovement, employee.currentPosition),
    actionPlan10: certificationFor(priorityImprovement, employee.currentPosition),
    gapSummary: skillGap.length === 0 ? "Skill utama sudah selaras." : `Perlu penguatan pada ${skillGap.slice(0, 2).join(" dan ")}.`,
  };
}

function getJobDescription(position: string) {
  const job = jobDescriptions.find((row) => row.position === position)
    ?? jobDescriptions.find((row) => normalize(position).includes(normalize(row.department)) || normalize(row.position).includes(normalize(position)));
  return job?.responsibilities.slice(0, 3) ?? [
    "Menjalankan scope posisi saat ini sesuai KPI fungsi, risiko, dan kepatuhan.",
    "Menggunakan data operasional untuk problem solving dan rekomendasi perbaikan.",
    "Berkoordinasi lintas fungsi untuk memastikan target kerja tercapai.",
  ];
}

function buildAiGapAnalysis(employee: EmployeeMaster, requiredSkills: string[], skillGap: string[], jobDescription: string[]) {
  const strengths = employee.strength.slice(0, 2).join(", ") || "strength utama belum lengkap";
  const weaknesses = employee.weakness.slice(0, 2).join(", ") || "weakness belum tervalidasi";
  const gapText = skillGap.length ? skillGap.slice(0, 2).join(", ") : "tidak ada gap kritikal";
  return `AI mock menilai ${employee.name} kuat pada ${strengths}, namun perlu menutup ${gapText}. Analisis mempertimbangkan posisi ${employee.currentPosition}, masa kerja ${calculateYears(employee.joinDate)}, masa posisi ${employee.currentPositionDuration ?? calculateYears(employee.lastPromotionDate)}, required skills OD (${requiredSkills.slice(0, 3).join(", ")}), job description OD (${jobDescription[0]}), serta weakness: ${weaknesses}.`;
}

function filterEmployees(employees: EmployeeMaster[], filters: ModuleFilters) {
  const selectedBu = filters.businessUnit ?? filters.bu;
  return employees.filter((employee) => matchesOrgFilters(employee, filters)
    && (!filters.employee || employee.name === filters.employee)
    && (!filters.talent || (filters.talent === "talent" ? isTalentRetention({ nik: employee.employeeId, name: employee.name }) : !isTalentRetention({ nik: employee.employeeId, name: employee.name })))
    && (!selectedBu || selectedBu === "ALL" || (
      selectedBu.toUpperCase() === "MTL" ? employee.businessUnit.toUpperCase().includes("MUTIARA TANJUNG LESTARI") :
      selectedBu.toUpperCase() === "BERAU COAL" ? employee.businessUnit.toUpperCase().includes("BERAU COAL") :
      employee.businessUnit === selectedBu
    ))
    && matchesKeyword([
      employee.name,
      employee.employeeId,
      employee.profileId,
      employee.currentPosition,
      employee.businessUnit,
      employee.department,
      employee.division,
      employee.directorate,
      ...employee.currentSkills,
    ], filters.q));
}

function matchesOrgFilters(row: { directorate: string; division: string; department: string; position?: string; currentPosition?: string }, filters: ModuleFilters) {
  return (!filters.directorate || row.directorate === filters.directorate)
    && (!filters.division || row.division === filters.division)
    && (!filters.department || row.department === filters.department)
    && (!filters.position || (row.position ?? row.currentPosition) === filters.position);
}

function matchesKeyword(values: Array<string | null | undefined>, keyword?: string) {
  if (!keyword) return true;
  const needle = keyword.trim().toLocaleLowerCase("id-ID");
  if (!needle) return true;
  const terms = needle.split(/\s+/).filter(Boolean);
  const haystack = values.filter(Boolean).map((v) => v!.toLocaleLowerCase("id-ID")).join(" ");
  return terms.every((term) => haystack.includes(term));
}

function uniqueSorted(values: string[]) {
  return Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b));
}

function uniqueOrgOptions(options: Array<{ directorate: string; division: string; department: string }>) {
  const seen = new Set<string>();
  return options.filter((option) => {
    if (!option.directorate || !option.division || !option.department) return false;
    const key = `${option.directorate}::${option.division}::${option.department}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).sort((a, b) =>
    a.directorate.localeCompare(b.directorate)
    || a.division.localeCompare(b.division)
    || a.department.localeCompare(b.department)
  );
}

function getRequiredSkills(position: string) {
  return positionSkills.find((row) => row.position === position)?.requiredSkills
    ?? positionSkills.find((row) => normalize(position).includes(normalize(row.department)) || normalize(row.position).includes(normalize(position)))?.requiredSkills
    ?? ["Leadership", "Stakeholder management", "Business acumen", "Data analysis"];
}

function getPromotionTarget(position: string) {
  if (/manager/i.test(position)) return `Head of ${position.replace(/manager/i, "").trim() || "Department"}`;
  if (/superintendent/i.test(position)) return position.replace(/superintendent/i, "Manager");
  if (/supervisor/i.test(position)) return position.replace(/supervisor/i, "Superintendent");
  if (/specialist|engineer|officer|analyst/i.test(position)) return `${position} Supervisor`;
  return `${position} Senior`;
}

function findSuccessor(employee: EmployeeMaster, employees: EmployeeMaster[]) {
  const sameFunction = employees
    .filter((candidate) => candidate.profileId !== employee.profileId && (candidate.department === employee.department || candidate.division === employee.division))
    .sort((a, b) => overlap(b.currentSkills, employee.currentSkills) - overlap(a.currentSkills, employee.currentSkills));
  return sameFunction[0]?.name ?? "Belum ada kandidat";
}

function resolveOrgUnit(department: string, position = "") {
  return orgUnits.find((unit) => unit.department === department)
    ?? orgUnits.find((unit) => unit.positions.includes(position))
    ?? { directorate: "OPERATION & HSE DIRECTORATE", division: department, department, positions: [] };
}

function normalizeDirectorate(value: string | null | undefined) {
  const normalized = displayValue(value).toLocaleLowerCase("id-ID");
  if (/marketing|commercial|sales/.test(normalized)) return "MARKETING DIRECTORATE";
  if (/legal|compliance/.test(normalized)) return "LEGAL DIRECTORATE";
  if (/hr|human|general|corporate|community/.test(normalized)) return "HRGS DIRECTORATE";
  if (/finance|audit|accounting|treasury|budget/.test(normalized)) return "FINANCE DIRECTORATE";
  return "OPERATION & HSE DIRECTORATE";
}

function inferCareerLevel(position: string) {
  const source = position.toLocaleLowerCase("id-ID");
  if (/gm\b|general manager|\bhead\b|director|direktur/.test(source)) return "GM/Head";
  if (/senior manager|sr\.?\s*manager|senior mgr|sr\.?\s*mgr/.test(source)) return "Manager";
  if (/\bmanager\b|\bmgr\b/.test(source)) return "Manager";
  if (/superintendent|\bsupt\b|senior specialist|sr\.?\s*specialist|senior engineer|sr\.?\s*engineer|senior analyst|sr\.?\s*analyst|senior geologist|sr\.?\s*geologist|senior surveyor|sr\.?\s*surveyor|senior advisor|sr\.?\s*advisor/.test(source)) return "Superintendent";
  if (/supervisor|\bspv\b|specialist|section head|lead engineer|lead officer|lead specialist/.test(source)) return "Supervisor";
  if (/foreman|engineer|analyst|geologist|surveyor/.test(source)) return "Specialist";
  if (/officer|trainer|instructor|facilitator|administrator|planner|buyer|controller|inspector|paramedic|nurse/.test(source)) return "Officer";
  return "Staff";
}

function estimateLastPromotion(joinDate: Date, yearsOfService: number) {
  const date = new Date(joinDate);
  date.setFullYear(date.getFullYear() + Math.max(1, Math.floor(yearsOfService / 2)));
  return date.toISOString();
}

function calculateYears(date: string) {
  const diff = Date.now() - new Date(date).getTime();
  return `${Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24 * 365)))} tahun`;
}

function positionLevelRank(position: string) {
  const level = inferCareerLevel(position);
  if (level === "GM/Head") return 6;
  if (level === "Manager") return 5;
  if (level === "Superintendent") return 4;
  if (level === "Supervisor") return 3;
  if (level === "Specialist") return 2;
  if (level === "Officer") return 2;
  if (level === "Staff") return 1;
  return 0;
}

function average(values: number[]) {
  return values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;
}

function getTalentClass(potential = 70, readiness = 70) {
  if (potential >= 88 && readiness >= 84) return "High Potential";
  if (potential >= 78 && readiness >= 76) return "Core Talent";
  return "Emerging Talent";
}

function getPromotionStatus(performance: number[], potential = 70, readiness = 70): EmployeeMaster["promotionStatus"] {
  const performanceAverage = performance.length ? performance.reduce((sum, value) => sum + value, 0) / performance.length : 70;
  const score = performanceAverage * 0.4 + potential * 0.3 + readiness * 0.3;
  if (score >= 88) return "Completed";
  if (score >= 82) return "Approved";
  if (score < 68) return "Rejected";
  return "Pending";
}

function normalizePromotionStatus(status: string | undefined, nextPromotionPic: string | undefined, fallback: string) {
  const normalized = status?.trim();
  if (normalized && !/^@\d+@$/.test(normalized)) return normalized;
  if (!normalized) return fallback;

  const nextStep = nextPromotionPic?.split("/")[0]?.trim();
  if (nextStep === "Approved Dir.") return "Verified by HROD";
  if (nextPromotionPic?.startsWith("Approved Dir./Bus. Head")) return "Verified by HROD";
  if (nextStep === "Verified by HROD") return "Verified by HRBP";
  if (nextStep === "Approved Div. Head") return "Submitted";
  return fallback;
}

function estimateBirthDate(yearsOfService: number, index: number) {
  const estimatedAge = Math.min(59, Math.max(37, Math.round(yearsOfService + 29 + (index % 8) * 1.7)));
  const date = new Date();
  date.setFullYear(date.getFullYear() - estimatedAge);
  date.setMonth(index % 12, 15);
  return date;
}

function calculateAge(birthDate: Date) {
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const hasBirthdayPassed = today.getMonth() > birthDate.getMonth()
    || (today.getMonth() === birthDate.getMonth() && today.getDate() >= birthDate.getDate());
  if (!hasBirthdayPassed) age -= 1;
  return age;
}

function addYears(date: Date, years: number) {
  const next = new Date(date);
  next.setFullYear(next.getFullYear() + years);
  return next;
}

function daysUntil(date: Date) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function formatRemainingTime(days: number) {
  if (days < 0) return `${Math.abs(days)} hari overdue`;
  if (days < 365) return `${days} hari`;
  const years = Math.floor(days / 365);
  const months = Math.floor((days % 365) / 30);
  return months ? `${years} tahun ${months} bulan` : `${years} tahun`;
}

function getRetirementStatus(remainingDays: number) {
  if (remainingDays < 0) return "Overdue";
  if (remainingDays <= 180) return "Critical";
  if (remainingDays <= 730) return "Warning";
  return "Normal";
}

function recommendationFor(gap: string, index: number) {
  const prefix = ["Coaching", "Mentoring", "Training", "Certification", "Project Assignment"][index % 5];
  if (/cost|budget|financial/i.test(gap)) return `${prefix}: Mine Cost & Budget Control`;
  if (/safety|hse|risk/i.test(gap)) return `${prefix}: Safety Leadership & Risk Control`;
  if (/data|analysis|analytics/i.test(gap)) return `${prefix}: Advanced Data Analysis`;
  return `${prefix}: ${gap} Development Sprint`;
}

function inferStrengths(technical: string[], behavioral: string[]) {
  return [
    technical[0],
    technical[1],
    behavioral[0],
  ].filter((item): item is string => Boolean(item)).slice(0, 3);
}

function inferWeaknesses(position: string, technical: string[]) {
  const current = technical.join(" ");
  const required = getRequiredSkills(position);
  const gaps = required.filter((skill) => !current.toLocaleLowerCase("id-ID").includes(skill.toLocaleLowerCase("id-ID")));
  return (gaps.length ? gaps : ["Cross-functional stakeholder alignment", "Data-driven decision making"]).slice(0, 3);
}

function projectOjtFor(gap: string, currentPosition: string, targetPosition: string) {
  if (/cost|budget|financial/i.test(gap)) return `70% Project/OJT: pimpin cost reduction mini-project pada ${currentPosition} dengan target saving terukur untuk kesiapan ${targetPosition}.`;
  if (/safety|hse|risk/i.test(gap)) return `70% Project/OJT: jalankan safety improvement project lintas shift dan review kontrol risiko kritikal.`;
  if (/data|analysis|analytics/i.test(gap)) return `70% Project/OJT: bangun dashboard KPI operasional sederhana dan gunakan dalam weekly performance review.`;
  return `70% Project/OJT: stretch assignment terkait ${gap} dengan output bisnis yang divalidasi atasan.`;
}

function coachingFor(gap: string, currentPosition: string) {
  if (/leadership|stakeholder|influence/i.test(gap)) return `20% Coaching/Mentoring: mentoring dua mingguan dengan Superintendent/Manager untuk decision making dan stakeholder alignment.`;
  return `20% Coaching/Mentoring: coaching bulanan dengan atasan ${currentPosition} untuk review progress IDP dan obstacle lapangan.`;
}

function certificationFor(gap: string, currentPosition: string) {
  if (/safety|hse|risk/i.test(gap) || /hse|safety/i.test(currentPosition)) return "10% Certification/Formal: refreshment K3/SMKP atau incident investigation.";
  if (/mine|pit|production|planning/i.test(currentPosition)) return "10% Certification/Formal: POP/POM, mine planning, atau short course operational excellence.";
  if (/cost|budget|financial/i.test(gap)) return "10% Certification/Formal: finance for non-finance atau mine cost control.";
  return "10% Certification/Formal: training/certification sesuai gap kompetensi utama.";
}

function successMetricFor(gap: string) {
  if (/cost|budget|financial/i.test(gap)) return "Cost variance membaik atau saving initiative tervalidasi oleh Finance/atasan.";
  if (/safety|hse|risk/i.test(gap)) return "Hazard control close-out rate meningkat dan tidak ada repeat finding kritikal.";
  if (/data|analysis|analytics/i.test(gap)) return "Dashboard dipakai minimal 4 kali dalam review KPI dan menghasilkan action item.";
  return "Output project disetujui atasan dan gap kompetensi turun minimal satu level.";
}

function activityStatus(index: number) {
  return ["Not Started", "On Progress", "Completed"][index % 3];
}

function skillMatches(current: string, required: string) {
  const a = normalize(current);
  const b = normalize(required);
  if (a.includes(b) || b.includes(a)) return true;

  const currentTokens = tokenizeSkill(current);
  const requiredTokens = tokenizeSkill(required);
  if (!currentTokens.length || !requiredTokens.length) return false;

  const matchedRequiredTokens = requiredTokens.filter((requiredToken) =>
    currentTokens.some((currentToken) => currentToken === requiredToken || currentToken.includes(requiredToken) || requiredToken.includes(currentToken))
  );

  return matchedRequiredTokens.length === requiredTokens.length;
}

function overlap(a: string[], b: string[]) {
  const set = new Set(a.map(normalize));
  return b.map(normalize).filter((item) => set.has(item)).length;
}

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function tokenizeSkill(value: string) {
  return value
    .toLocaleLowerCase("id-ID")
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 2);
}

function displayValue(value: string | null | undefined) {
  const cleaned = String(value ?? "").trim();
  return cleaned || "-";
}

function normalizePositionName(value: string | null | undefined) {
  const cleaned = displayValue(value);
  return POSITION_NAME_FIXES[cleaned] ?? cleaned;
}

function hasPromotionStatus(status: string) {
  const cleaned = status.trim();
  return Boolean(cleaned && cleaned !== "-" && !/^data sample$/i.test(cleaned));
}
