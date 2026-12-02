export interface RealCatalogRawRow {
  id: string;
  entity: string;
  rawTitle: string;
  trainingTitle: string;
  category: string;
  vendor: string;
  trainingType: string;
  tnaStatus: string;
  skill?: string;
  stemType?: "STEM" | "Non-STEM";
  cost?: number;
  flightCost?: number;
  hotelCost?: number;
  updCost?: number;
  transportCost?: number;
  totalCost?: number;
  budgetCode?: string;
  scheduleDate?: string;
  preAssessmentRequired?: string;
  targetAudience?: string;
  description?: string;
}

export const RAW_REAL_TRAINING_CATALOG: RealCatalogRawRow[] = [
  { id: "BC-001", entity: "BC", rawTitle: "CHRP - BNSP", trainingTitle: "CHRP - BNSP", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Public", tnaStatus: "TNA" },
  { id: "BC-002", entity: "BC", rawTitle: "Coaltrans Asia", trainingTitle: "Coaltrans Asia", category: "Seminar", vendor: "FastMarket", trainingType: "Public", tnaStatus: "NON TNA" },
  { id: "BC-003", entity: "BC", rawTitle: "Competent Person Indonesia", trainingTitle: "Competent Person Indonesia", category: "Non Sertifikasi", vendor: "LSP PERHAPI", trainingType: "Public", tnaStatus: "NON TNA" },
  { id: "BC-004", entity: "BC", rawTitle: "Conflict Management and Problem Solving", trainingTitle: "Conflict Management and Problem Solving", category: "Semi Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Inhouse", tnaStatus: "TNA" },
  { id: "BC-005", entity: "BC", rawTitle: "CPI", trainingTitle: "CPI", category: "Non Sertifikasi", vendor: "LSP PERHAPI", trainingType: "Public", tnaStatus: "NON TNA" },
  { id: "BC-006", entity: "BC", rawTitle: "Fraud Auditing 2", trainingTitle: "Fraud Auditing 2", category: "Sertifikasi", vendor: "PT CFA", trainingType: "Public", tnaStatus: "TNA" },
  { id: "BC-007", entity: "BC", rawTitle: "Internal Auditor ISM Code", trainingTitle: "Internal Auditor ISM Code", category: "Sertifikasi", vendor: "Diorama", trainingType: "Public", tnaStatus: "TNA" },
  { id: "BC-008", entity: "BC", rawTitle: "Investigative Audit", trainingTitle: "Investigative Audit", category: "Sertifikasi", vendor: "YPIA", trainingType: "Public", tnaStatus: "TNA" },
  { id: "BC-009", entity: "BC", rawTitle: "IRMS", trainingTitle: "IRMS", category: "Semi Sertifikasi", vendor: "Indonesia Rock Mechanics Society", trainingType: "Public", tnaStatus: "NON TNA" },
  { id: "BC-010", entity: "BC", rawTitle: "ISI", trainingTitle: "ISI", category: "Non Sertifikasi", vendor: "Ikatan Surveyor Indonesia", trainingType: "Public", tnaStatus: "NON TNA" },
  { id: "BC-011", entity: "BC", rawTitle: "ISPS Code PFSO", trainingTitle: "ISPS Code PFSO", category: "Sertifikasi", vendor: "RSO DON Profesional", trainingType: "Public", tnaStatus: "NON TNA" },
  { id: "BC-012", entity: "BC", rawTitle: "Kepelabuhan Type A Management Level", trainingTitle: "Kepelabuhan Type A Management Level", category: "Sertifikasi", vendor: "PKSPL IPB", trainingType: "Public", tnaStatus: "TNA" },
  { id: "BC-013", entity: "BC", rawTitle: "Leader As a Coach and Game Changer", trainingTitle: "Leader As a Coach and Game Changer", category: "Training", vendor: "PT Tekno Inovasi Bersama", trainingType: "Inhouse", tnaStatus: "NON TNA" },
  { id: "BC-014", entity: "BC", rawTitle: "Low Rank Coal", trainingTitle: "Low Rank Coal", category: "Non Sertifikasi", vendor: "Sucofindo", trainingType: "Inhouse", tnaStatus: "NON TNA" },
  { id: "BC-015", entity: "BC", rawTitle: "Managing the Organiization Talent - APR", trainingTitle: "Managing the Organization Talent - APR", category: "Sertifikasi", vendor: "PPM", trainingType: "Public", tnaStatus: "NON TNA" },
  { id: "BC-016", entity: "BC", rawTitle: "MineScape", trainingTitle: "MineScape", category: "Sertifikasi", vendor: "Datamine", trainingType: "Public", tnaStatus: "TNA" },
  { id: "BC-017", entity: "BC", rawTitle: "Minex", trainingTitle: "Minex", category: "Sertifikasi", vendor: "PT Arnoc Indonesia", trainingType: "Inhouse", tnaStatus: "TNA" },
  { id: "BC-018", entity: "BC", rawTitle: "MPP - Ayam KUB dan Budidaya Hidroponik", trainingTitle: "MPP - Ayam KUB dan Budidaya Hidroponik", category: "Non Sertifikasi", vendor: "PT Prosyd Bina Solusindo", trainingType: "Public", tnaStatus: "NON TNA" },
  { id: "BC-019", entity: "BC", rawTitle: "MPP - Climate Risk Analysis Training Course", trainingTitle: "MPP - Climate Risk Analysis Training Course", category: "Sertifikasi", vendor: "PT Prosyd Bina Solusindo", trainingType: "Public", tnaStatus: "NON TNA" },
  { id: "BC-020", entity: "BC", rawTitle: "MPP - Integrated Farming", trainingTitle: "MPP - Integrated Farming", category: "Non Sertifikasi", vendor: "PT Prosyd Bina Solusindo", trainingType: "Public", tnaStatus: "NON TNA" },
  { id: "BC-021", entity: "BC", rawTitle: "MPP - Kursus Barber", trainingTitle: "MPP - Kursus Barber", category: "Non Sertifikasi", vendor: "PT Prosyd Bina Solusindo", trainingType: "Public", tnaStatus: "NON TNA" },
  { id: "BC-022", entity: "BC", rawTitle: "MPP - Kursus Korter", trainingTitle: "MPP - Kursus Korter", category: "Non Sertifikasi", vendor: "PT Prosyd Bina Solusindo", trainingType: "Public", tnaStatus: "NON TNA" },
  { id: "BC-023", entity: "BC", rawTitle: "MPP - Perencanaan Pasca Tambang Mineral & Batubara (RPT)", trainingTitle: "MPP - Perencanaan Pasca Tambang Mineral & Batubara (RPT)", category: "Sertifikasi", vendor: "Teknominerba (BNSP)", trainingType: "Public", tnaStatus: "NON TNA" },
  { id: "BC-024", entity: "BC", rawTitle: "MPP - Perikanan", trainingTitle: "MPP - Perikanan", category: "Non Sertifikasi", vendor: "PT Prosyd Bina Solusindo", trainingType: "Public", tnaStatus: "NON TNA" },
  { id: "BC-025", entity: "BC", rawTitle: "MPP - Usaha Peternakan / Budidaya Ayam KUB dan Kambing", trainingTitle: "MPP - Usaha Peternakan / Budidaya Ayam KUB dan Kambing", category: "Non Sertifikasi", vendor: "PT Prosyd Bina Solusindo", trainingType: "Public", tnaStatus: "NON TNA" },
  { id: "BC-026", entity: "BC", rawTitle: "MPP - Usaha Peternakan Ayam dan Lele", trainingTitle: "MPP - Usaha Peternakan Ayam dan Lele", category: "Non Sertifikasi", vendor: "PT Prosyd Bina Solusindo", trainingType: "Public", tnaStatus: "NON TNA" },
  { id: "BC-027", entity: "BC", rawTitle: "MPP - Usaha Peternakan Terpadu", trainingTitle: "MPP - Usaha Peternakan Terpadu", category: "Non Sertifikasi", vendor: "PT Prosyd Bina Solusindo", trainingType: "Public", tnaStatus: "NON TNA" },
  { id: "BC-028", entity: "BC", rawTitle: "POP PT. ATT", trainingTitle: "POP PT. ATT", category: "Sertifikasi", vendor: "LSP PERHAPI", trainingType: "Public", tnaStatus: "NON TNA" },
  { id: "BC-029", entity: "BC", rawTitle: "Problem Solving and Game Changer", trainingTitle: "Problem Solving and Game Changer", category: "Non Sertifikasi", vendor: "ESQ", trainingType: "Inhouse", tnaStatus: "NON TNA" },
  { id: "BC-030", entity: "BC", rawTitle: "Professional Qualified Internal Auditor", trainingTitle: "Professional Qualified Internal Auditor", category: "Sertifikasi", vendor: "YPIA", trainingType: "Public", tnaStatus: "TNA" },
  { id: "BC-031", entity: "BC", rawTitle: "Program Benchmarking Industri dan Teknologi Global", trainingTitle: "Program Benchmarking Industri dan Teknologi Global", category: "Non Sertifikasi", vendor: "PT Tekno Inovasi Bersama", trainingType: "Inhouse", tnaStatus: "NON TNA" },
  { id: "BC-032", entity: "BC", rawTitle: "Project Management base on PMBOK", trainingTitle: "Project Management base on PMBOK", category: "Semi Sertifikasi", vendor: "PT Prosyd Bina Solusindo", trainingType: "Inhouse", tnaStatus: "TNA" },
  { id: "BC-033", entity: "BC", rawTitle: "Qualified Risk Management Professional (QRMP)", trainingTitle: "Qualified Risk Management Professional (QRMP)", category: "Sertifikasi", vendor: "CRMS", trainingType: "Public", tnaStatus: "TNA" },
  { id: "BC-034", entity: "BC", rawTitle: "Quality Internal Audit Tingkat Lanjutan", trainingTitle: "Quality Internal Audit Tingkat Lanjutan", category: "Sertifikasi", vendor: "YPIA", trainingType: "Public", tnaStatus: "TNA" },
  { id: "BC-035", entity: "BC", rawTitle: "Rare Earth Elements", trainingTitle: "Rare Earth Elements", category: "Sertifikasi", vendor: "Edublast", trainingType: "Inhouse", tnaStatus: "NON TNA" },
  { id: "BC-036", entity: "BC", rawTitle: "Reklamasi & Revegetasi Lahan Paska Tambang", trainingTitle: "Reklamasi & Revegetasi Lahan Pasca Tambang", category: "Non Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Inhouse", tnaStatus: "TNA" },
  { id: "BC-037", entity: "BC", rawTitle: "Reklamasi Pada Kegiatan Pertambangan Batubara", trainingTitle: "Reklamasi Pada Kegiatan Pertambangan Batubara", category: "Sertifikasi", vendor: "Teknominerba (BNSP)", trainingType: "Public", tnaStatus: "TNA" },
  { id: "BC-038", entity: "BC", rawTitle: "Sertifikasi Praktisi Hukum Perusahaan & Hub. Industrial", trainingTitle: "Sertifikasi Praktisi Hukum Perusahaan & Hub. Industrial", category: "Sertifikasi", vendor: "Justitia", trainingType: "Public", tnaStatus: "NON TNA" },
  { id: "BC-039", entity: "BC", rawTitle: "Training Excel Basic to Intermediate", trainingTitle: "Training Excel Basic to Intermediate", category: "Semi Sertifikasi", vendor: "Ryan Angga Saputra", trainingType: "Inhouse", tnaStatus: "TNA" },
  { id: "BC-040", entity: "BC", rawTitle: "AI Catalyst", trainingTitle: "Workshop AI Catalyst", category: "Sertifikasi", vendor: "PT Tekno Inovasi Bersama", trainingType: "Inhouse", tnaStatus: "NON TNA" },
  { id: "BC-041", entity: "BC", rawTitle: "Deep Drilling, CBM adn UCG", trainingTitle: "Workshop Deep Drilling, CBM and UCG", category: "Sertifikasi", vendor: "PSE UGM", trainingType: "Public", tnaStatus: "NON TNA" },
  { id: "MTL-001", entity: "MTL", rawTitle: "3 Winning Behavior", trainingTitle: "3 Winning Behavior", category: "Sertifikasi", vendor: "Internal", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-002", entity: "MTL", rawTitle: "Ahli K3 Listrik", trainingTitle: "Ahli K3 Listrik", category: "Sertifikasi", vendor: "SSU PUSAT", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-003", entity: "MTL", rawTitle: "Ahli K3 Pertambangan", trainingTitle: "Ahli K3 Pertambangan", category: "Sertifikasi", vendor: "Pusat Pengembangan Sumber Daya Manusia", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-004", entity: "MTL", rawTitle: "Ahli Muda Konstruksi; Supervisor Mekanik; TKBT 2", trainingTitle: "Ahli Muda Konstruksi; Supervisor Mekanik; TKBT 2", category: "Sertifikasi", vendor: "SSU PUSAT", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-005", entity: "MTL", rawTitle: "Ahli Muda Teknik Jalan", trainingTitle: "Ahli Muda Teknik Jalan", category: "Sertifikasi", vendor: "PT Prosyd Bina Solusindo", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-006", entity: "MTL", rawTitle: "Ahli Muda Teknik Jembatan", trainingTitle: "Ahli Muda Teknik Jembatan", category: "Sertifikasi", vendor: "PT Prosyd Bina Solusindo", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-007", entity: "MTL", rawTitle: "AK3 Pertambangan; Investigasi Insiden", trainingTitle: "AK3 Pertambangan; Investigasi Insiden", category: "Sertifikasi", vendor: "SSU PUSAT", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-008", entity: "MTL", rawTitle: "AK3U", trainingTitle: "AK3U", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-009", entity: "MTL", rawTitle: "Business Simulation ENDP", trainingTitle: "Business Simulation ENDP", category: "Training", vendor: "PT Tekno Inovasi Bersama", trainingType: "Inhouse", tnaStatus: "NON TNA" },
  { id: "MTL-010", entity: "MTL", rawTitle: "Coaltrans; Investigasi Insiden (Minerba)", trainingTitle: "Coaltrans Asia", category: "Seminar", vendor: "Budget Control", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-011", entity: "MTL", rawTitle: "Core Value ENDP", trainingTitle: "Core Value ENDP", category: "Sertifikasi", vendor: "Internal", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-012", entity: "MTL", rawTitle: "EMDP", trainingTitle: "EMDP", category: "Training", vendor: "PT Tekno Inovasi Bersama", trainingType: "Inhouse", tnaStatus: "NON TNA" },
  { id: "MTL-013", entity: "MTL", rawTitle: "ESQ NLP PRACTITIONER", trainingTitle: "ESQ NLP PRACTITIONER", category: "Training", vendor: "PT Arga Bangun Bangsa", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-014", entity: "MTL", rawTitle: "High Impact ENDP", trainingTitle: "High Impact ENDP", category: "Training", vendor: "PT Tekno Inovasi Bersama", trainingType: "Inhouse", tnaStatus: "NON TNA" },
  { id: "MTL-015", entity: "MTL", rawTitle: "HR Supervisor", trainingTitle: "HR Supervisor", category: "Training", vendor: "PT Patrari Jaya Utama", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-016", entity: "MTL", rawTitle: "ISO 9001", trainingTitle: "ISO 9001", category: "Training", vendor: "SSU PUSAT", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-017", entity: "MTL", rawTitle: "Inspectur Welding Basic", trainingTitle: "Inspectur Welding Basic", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-018", entity: "MTL", rawTitle: "Investigasi Kecelakaan", trainingTitle: "Investigasi Kecelakaan", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-019", entity: "MTL", rawTitle: "ISMKP", trainingTitle: "ISMKP", category: "Non Sertifikasi", vendor: "SSU PUSAT", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-020", entity: "MTL", rawTitle: "JNDP", trainingTitle: "JNDP", category: "Training", vendor: "PT Tekno Inovasi Bersama", trainingType: "Inhouse", tnaStatus: "NON TNA" },
  { id: "MTL-021", entity: "MTL", rawTitle: "Juru Ikat Beban", trainingTitle: "Juru Ikat Beban", category: "Sertifikasi", vendor: "PT Prosyd Bina Solusindo", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-022", entity: "MTL", rawTitle: "Leader As a Coach and Game Changer", trainingTitle: "Leader As a Coach and Game Changer", category: "Training", vendor: "PT Tekno Inovasi Bersama", trainingType: "Inhouse", tnaStatus: "NON TNA" },
  { id: "MTL-023", entity: "MTL", rawTitle: "Leadership to high performance", trainingTitle: "Leadership to High Performance", category: "Training", vendor: "PT Arga Bangun Bangsa", trainingType: "Inhouse", tnaStatus: "TNA" },
  { id: "MTL-024", entity: "MTL", rawTitle: "Lowboy", trainingTitle: "Lowboy", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Inhouse", tnaStatus: "TNA" },
  { id: "MTL-025", entity: "MTL", rawTitle: "Mining Economic ENDP", trainingTitle: "Mining Economic ENDP", category: "Training", vendor: "PT Tekno Inovasi Bersama", trainingType: "Inhouse", tnaStatus: "NON TNA" },
  { id: "MTL-026", entity: "MTL", rawTitle: "Miracle Women", trainingTitle: "Miracle Women - Perispeta", category: "Training", vendor: "PT Arga Bangun Bangsa", trainingType: "Inhouse", tnaStatus: "TNA" },
  { id: "MTL-027", entity: "MTL", rawTitle: "MMDP", trainingTitle: "MMDP", category: "Training", vendor: "PT Tekno Inovasi Bersama", trainingType: "Inhouse", tnaStatus: "NON TNA" },
  { id: "MTL-028", entity: "MTL", rawTitle: "OHC; Rigger; Forklift 2", trainingTitle: "OHC; Rigger; Forklift 2", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-029", entity: "MTL", rawTitle: "Operator A2B", trainingTitle: "Operator A2B", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-030", entity: "MTL", rawTitle: "Operator Trailer", trainingTitle: "Operator Trailer", category: "Sertifikasi", vendor: "SSU PUSAT", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-031", entity: "MTL", rawTitle: "P3K - Offline", trainingTitle: "P3K", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-032", entity: "MTL", rawTitle: "Patrari Jaya", trainingTitle: "Patrari Jaya", category: "Sertifikasi", vendor: "Budget Control", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-033", entity: "MTL", rawTitle: "Patrari Jaya (2); AK3 Pertambangan", trainingTitle: "Patrari Jaya (2); AK3 Pertambangan", category: "Sertifikasi", vendor: "Budget Control", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-034", entity: "MTL", rawTitle: "Patrari Jaya (3); ESQ", trainingTitle: "Patrari Jaya (3); ESQ", category: "Sertifikasi", vendor: "Budget Control", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-035", entity: "MTL", rawTitle: "Perencanaan dan Pemeliharaan Jalan", trainingTitle: "Perencanaan dan Pemeliharaan Jalan", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-036", entity: "MTL", rawTitle: "Perpanjangan Juru Las", trainingTitle: "Perpanjangan Juru Las", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-037", entity: "MTL", rawTitle: "Pesawat Angkat dan Angkut", trainingTitle: "Pesawat Angkat dan Angkut", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-038", entity: "MTL", rawTitle: "PHI", trainingTitle: "PHI", category: "Training", vendor: "PT Justitia Global Mandiri", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-039", entity: "MTL", rawTitle: "PHI; TOT Level 3", trainingTitle: "PHI; TOT Level 3", category: "Training", vendor: "SSU PUSAT", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-040", entity: "MTL", rawTitle: "Pneumatic ; PHI", trainingTitle: "Pneumatic ; PHI", category: "Training", vendor: "Budget Control", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-041", entity: "MTL", rawTitle: "Pneumatic Control", trainingTitle: "Pneumatic Control", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-042", entity: "MTL", rawTitle: "POM", trainingTitle: "POM", category: "Sertifikasi", vendor: "SSU PUSAT", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-043", entity: "MTL", rawTitle: "POP - GLDP", trainingTitle: "POP - GLDP", category: "Sertifikasi", vendor: "PT Prosyd Bina Solusindo", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-044", entity: "MTL", rawTitle: "PPPA", trainingTitle: "PPPA", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-045", entity: "MTL", rawTitle: "PPPA; TOT Level 3 (1)", trainingTitle: "PPPA; TOT Level 3 (1)", category: "Sertifikasi", vendor: "SSU PUSAT", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-046", entity: "MTL", rawTitle: "Praktisi Hukum dan Industri", trainingTitle: "Praktisi Hukum dan Industri", category: "Training", vendor: "PT Justitia Global Mandiri", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-047", entity: "MTL", rawTitle: "Presentation Skill", trainingTitle: "Presentation Skill", category: "Training", vendor: "SSU Pusat", trainingType: "Inhouse", tnaStatus: "NON TNA" },
  { id: "MTL-048", entity: "MTL", rawTitle: "Preventif Maintenance & Daily Inspaction", trainingTitle: "Preventif Maintenance & Daily Inspection", category: "Training", vendor: "PT Trakindo Utama", trainingType: "Inhouse", tnaStatus: "NON TNA" },
  { id: "MTL-049", entity: "MTL", rawTitle: "Problem Solving ENDP", trainingTitle: "Problem Solving ENDP", category: "Training", vendor: "PT Tekno Inovasi Bersama", trainingType: "Inhouse", tnaStatus: "NON TNA" },
  { id: "MTL-050", entity: "MTL", rawTitle: "Project Cost Estimation", trainingTitle: "Project Cost Estimation", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-051", entity: "MTL", rawTitle: "Project Management ENDP", trainingTitle: "Project Management ENDP", category: "Training", vendor: "PT Tekno Inovasi Bersama", trainingType: "Inhouse", tnaStatus: "NON TNA" },
  { id: "MTL-052", entity: "MTL", rawTitle: "Project Planning and Controlling", trainingTitle: "Project Planning and Controlling", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-053", entity: "MTL", rawTitle: "Qualified Risk Management Professional (QRMP)", trainingTitle: "Qualified Risk Management Professional (QRMP)", category: "Training", vendor: "CRMS", trainingType: "Inhouse", tnaStatus: "NON TNA" },
  { id: "MTL-054", entity: "MTL", rawTitle: "Re Auditor Energi", trainingTitle: "Re Auditor Energi", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-055", entity: "MTL", rawTitle: "Re Forklift 2", trainingTitle: "Re Forklift 2", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-056", entity: "MTL", rawTitle: "Re Investigasi Insiden", trainingTitle: "Re Investigasi Insiden", category: "Sertifikasi", vendor: "PT Indotraining", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-057", entity: "MTL", rawTitle: "Re OHC - Kemnaker", trainingTitle: "Re OHC - Kemnaker", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-058", entity: "MTL", rawTitle: "Re Pita Transport - Kemnaker", trainingTitle: "Re Pita Transport - Kemnaker", category: "Sertifikasi", vendor: "PT Prosyd Bina Solusindo", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-059", entity: "MTL", rawTitle: "Re PLB3", trainingTitle: "Re PLB3", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-060", entity: "MTL", rawTitle: "Re Rigger - Kemnaker", trainingTitle: "Re Rigger - Kemnaker", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-061", entity: "MTL", rawTitle: "Reklamasi pada kegiatan pertambangan", trainingTitle: "Reklamasi pada Kegiatan Pertambangan", category: "Sertifikasi", vendor: "Tekno Minerba", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-062", entity: "MTL", rawTitle: "Resertifikasi Auditor Energi", trainingTitle: "Resertifikasi Auditor Energi", category: "Sertifikasi", vendor: "SSU PUSAT", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-063", entity: "MTL", rawTitle: "Resertifikasi Investigasi Insiden; TOT Level 3; Bejana Tekan", trainingTitle: "Resertifikasi Investigasi Insiden; TOT Level 3; Bejana Tekan", category: "Sertifikasi", vendor: "SSU PUSAT", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-064", entity: "MTL", rawTitle: "Sertifikasi A2B", trainingTitle: "Sertifikasi A2B", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Inhouse", tnaStatus: "TNA" },
  { id: "MTL-065", entity: "MTL", rawTitle: "Sertifikasi Hauler", trainingTitle: "Sertifikasi Hauler", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Inhouse", tnaStatus: "TNA" },
  { id: "MTL-066", entity: "MTL", rawTitle: "Six Sigma ENDP", trainingTitle: "Six Sigma ENDP", category: "Training", vendor: "PT Tekno Inovasi Bersama", trainingType: "Inhouse", tnaStatus: "NON TNA" },
  { id: "MTL-067", entity: "MTL", rawTitle: "SMDP", trainingTitle: "SMDP", category: "Training", vendor: "PT Tekno Inovasi Bersama", trainingType: "Inhouse", tnaStatus: "NON TNA" },
  { id: "MTL-068", entity: "MTL", rawTitle: "Supervisor Mekanik", trainingTitle: "Supervisor Mekanik", category: "Sertifikasi", vendor: "PT Prosyd Bina Solusindo", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-069", entity: "MTL", rawTitle: "TKBT 1", trainingTitle: "TKBT 1", category: "Sertifikasi", vendor: "PT Prosyd Bina Solusindo", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-070", entity: "MTL", rawTitle: "TKBT 1 dan 2", trainingTitle: "TKBT 1 dan 2", category: "Sertifikasi", vendor: "PT Prosyd Bina Solusindo", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-071", entity: "MTL", rawTitle: "TKBT 2", trainingTitle: "TKBT 2", category: "Sertifikasi", vendor: "PT Prosyd Bina Solusindo", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-072", entity: "MTL", rawTitle: "TKBT 2; Rigger; Preventif Maintenance; Utama Teknik Jalan & Jembatan", trainingTitle: "TKBT 2; Rigger; Preventif Maintenance; Utama Teknik Jalan & Jembatan", category: "Sertifikasi", vendor: "Budget Control", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-073", entity: "MTL", rawTitle: "TOT Level 3", trainingTitle: "TOT Level 3", category: "Sertifikasi", vendor: "PT Indotraining", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-074", entity: "MTL", rawTitle: "TOT Level 4", trainingTitle: "TOT Level 4", category: "Sertifikasi", vendor: "PT Patrari Jaya Utama", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-075", entity: "MTL", rawTitle: "TOT Level 4; AK3U", trainingTitle: "TOT Level 4; AK3U", category: "Sertifikasi", vendor: "SSU PUSAT", trainingType: "Public", tnaStatus: "TNA" },
  { id: "MTL-076", entity: "MTL", rawTitle: "Training ECDP 2", trainingTitle: "Training ECDP 2", category: "Sertifikasi", vendor: "SSU PUSAT", trainingType: "Public", tnaStatus: "TNA" },
];

export function inferSkillDomain(title: string, category: string): string {
  const text = `${title} ${category}`.toLowerCase();
  if (/\bmpp\b|budidaya|farming|barber|korter|perikanan|peternakan/.test(text)) {
    return "MPP & Workforce Transition";
  }
  if (/k3|ak3|smkp|pop|pom|p3k|investigasi|kecelakaan|insiden|tkbt|rigger|forklift|ohc|welding|lowboy|hauler|a2b|trailer|angkat|pesawat|bejana|pita transport|ismkp|isps/.test(text)) {
    return "HSE & Mining Safety (SMKP)";
  }
  if (/minescape|minex|drilling|cbm|ucg|rare earth|low rank coal|irms|isi|cpi|competent person|mining economic|perencanaan.*jalan|jembatan|konstruksi|mekanik|preventif|pneumatic|listrik/.test(text)) {
    return "Mine Planning & Engineering";
  }
  if (/reklamasi|revegetasi|pasca tambang|climate|plb3|pppa|auditor energi|lingkungan|iso 9001/.test(text)) {
    return "Environment & Sustainability";
  }
  if (/audit|fraud|qrmp|risk|hukum|phi|industri|pmbok|project management|project planning|project cost/.test(text)) {
    return "Audit, Risk & Legal Governance";
  }
  if (/ai catalyst|excel|teknologi|six sigma/.test(text)) {
    return "Digital, Data & Continuous Improvement";
  }
  if (/chrp|hr supervisor|talent|leader|leadership|coaching|coach|conflict|problem solving|presentation|ecdp|emdp|mmdp|smdp|jndp|endp|tot level|winning behavior|core value|esq|miracle women/.test(text)) {
    return "Leadership, HR & People Development";
  }
  if (/coaltrans|kepelabuhan/.test(text)) {
    return "Commercial, Logistics & Port Operations";
  }
  return "Operational Excellence";
}

export function inferStemType(title: string, skill: string): "STEM" | "Non-STEM" {
  const lower = `${title} ${skill}`.toLowerCase();
  if (
    /hse|mining|engineering|environment|digital|data|six sigma|audit energi|k3|smkp|pop|pom|minescape|minex|drilling|cbm|ucg|welding|listrik|konstruksi|jalan|jembatan|mekanik|pneumatic|preventif|reklamasi|plb3|pppa|ai|excel|teknologi|a2b|hauler|forklift|ohc|rigger|tkbt|lowboy|trailer|ismkp|ism code|isps/.test(
      lower
    )
  ) {
    return "STEM";
  }
  return "Non-STEM";
}

export function normalizeCatalogRecord(raw: RealCatalogRawRow) {
  const id = raw.id.trim();
  const entity = (raw.entity || (id.startsWith("MTL") ? "MTL" : "BC")).trim().toUpperCase();
  const rawTitle = (raw.rawTitle || raw.trainingTitle).trim();
  const trainingTitle = (raw.trainingTitle || raw.rawTitle).trim();
  const category = (raw.category || "Training").trim();
  const vendor = (raw.vendor || "Internal").trim();
  const trainingTypeRaw = (raw.trainingType || "Public").trim();
  const trainingType: "Inhouse" | "Public" | "Outhouse" = /^inhouse$/i.test(trainingTypeRaw)
    ? "Inhouse"
    : /^outhouse$/i.test(trainingTypeRaw)
    ? "Outhouse"
    : "Public";
  const tnaRaw = (raw.tnaStatus || "TNA").trim().toUpperCase();
  const tnaStatus = tnaRaw === "NON TNA" || tnaRaw === "NON-TNA" ? "NON TNA" : "TNA";

  const skill = raw.skill?.trim() || inferSkillDomain(trainingTitle, category);
  const stemType = raw.stemType || inferStemType(trainingTitle, skill);
  const cost = Number(raw.cost ?? 0) || 0;
  const flightCost = Number(raw.flightCost ?? 0) || 0;
  const hotelCost = Number(raw.hotelCost ?? 0) || 0;
  const updCost = Number(raw.updCost ?? 0) || 0;
  const transportCost = Number(raw.transportCost ?? 0) || 0;
  const totalCost = Number(raw.totalCost ?? cost + flightCost + hotelCost + updCost + transportCost) || 0;

  const budgetCode =
    raw.budgetCode?.trim() ||
    `${tnaStatus === "NON TNA" ? "NON-TNA" : "TNA"}-${entity}-2026`;
  const scheduleDate = raw.scheduleDate?.trim() || "Sesuai Jadwal 2026";
  const preAssessmentRequired =
    raw.preAssessmentRequired?.trim() ||
    (category.toLowerCase() === "sertifikasi"
      ? skill.includes("SMKP")
        ? "Wajib - Online Pre-Test SMKP"
        : "Wajib - Technical Baseline Exam"
      : category.toLowerCase() === "seminar"
      ? "Tidak Ada Pre-Assessment"
      : "Opsional - Pre-Training Survey");
  const targetAudience = raw.targetAudience?.trim() || `Karyawan ${entity}`;
  const description =
    raw.description?.trim() ||
    `${category} ${entity} (${trainingType} · ${tnaStatus})${rawTitle && rawTitle !== trainingTitle ? ` — Nama sumber: ${rawTitle}` : ""}`;

  return {
    id,
    entity,
    rawTitle,
    trainingTitle,
    category,
    skill,
    stemType,
    trainingType,
    tnaStatus,
    vendor,
    cost,
    flightCost,
    hotelCost,
    updCost,
    transportCost,
    totalCost,
    budgetCode,
    scheduleDate,
    preAssessmentRequired,
    targetAudience,
    description,
  };
}
