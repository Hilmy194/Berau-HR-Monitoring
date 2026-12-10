export interface PanelistCriterion {
  key: string;
  label: string;
}

export interface PanelistDimensionGroup {
  id: string;
  title: string;
  criteria: PanelistCriterion[];
}

export const RATING_OPTIONS = [
  { value: 1, label: "Kurang", shortLabel: "1 · Kurang" },
  { value: 2, label: "Cukup", shortLabel: "2 · Cukup" },
  { value: 3, label: "Baik", shortLabel: "3 · Baik" },
  { value: 4, label: "Baik Sekali", shortLabel: "4 · Baik Sekali" },
] as const;

export const CONCLUSION_OPTIONS = [
  "Lolos Presentasi (Passed)",
  "Mengulang Presentasi (Need Review)",
  "Tidak Lolos Presentasi (Not Passed)",
] as const;

export const PANELIST_DIMENSIONS: PanelistDimensionGroup[] = [
  {
    id: "dim1",
    title: "1. Konten Materi Presentasi (Presentation Material Content)",
    criteria: [
      { key: "1.1", label: "1.1. Kesesuaian materi dengan job description (Material conformity with job description)" },
      { key: "1.2", label: "1.2. Keaslian gagasan, kreativitas, & inovasi (Originality, creativity, & innovation)" },
      { key: "1.3", label: "1.3. Kontribusi (Contribution)" },
    ],
  },
  {
    id: "dim2",
    title: "2. Keterampilan Presentasi (Presentation Skill)",
    criteria: [
      { key: "2.1", label: "2.1. Penguasaan materi (Mastery of the material)" },
      { key: "2.2", label: "2.2. Sistematika & kejelasan dalam penyampaian materi (Systematic and clear in delivery)" },
      { key: "2.3", label: "2.3. Kepercayaan diri (Confidence)" },
      { key: "2.4", label: "2.4. Pengendalian waktu (Time control)" },
    ],
  },
  {
    id: "dim3",
    title: "3. Pengetahuan & Keterampilan Profesional (Professional Knowledge & Skill)",
    criteria: [
      { key: "3.1", label: "3.1. Pengetahuan di bidangnya (Knowledge)" },
      { key: "3.2", label: "3.2. Akurasi data yang disajikan (Accuracy of the data presented)" },
      { key: "3.3", label: "3.3. Pemanfaatan pengetahuan untuk aplikasi pekerjaan (Application of knowledge)" },
      { key: "3.4", label: "3.4. Analisa, berpikir kritis, & pemecahan masalah (Analytical, critical thinking, & problem solving)" },
    ],
  },
  {
    id: "dim4",
    title: "4. Pengelolaan Tugas (Managing Task)",
    criteria: [
      { key: "4.1", label: "4.1. Perencanaan kerja (Planning)" },
      { key: "4.2", label: "4.2. Implementasi & penyelesaian tugas (Implementation & task commitment)" },
      { key: "4.3", label: "4.3. Antisipasi permasalahan (Problem anticipation)" },
      { key: "4.4", label: "4.4. Kemampuan mengontrol dan mengevaluasi hasil kerja untuk usulan perbaikan (Job control and evaluation for the improvement proposal)" },
    ],
  },
  {
    id: "dim5",
    title: "5. Attitude & Interaksi (User Interaction)",
    criteria: [
      { key: "5.1", label: "5.1. Teamwork" },
      { key: "5.2", label: "5.2. Coordination and Communication skill" },
      { key: "5.3", label: "5.3. Problem Solving" },
      { key: "5.4", label: "5.4. Productivity / Effective and Efficient" },
      { key: "5.5", label: "5.5. Customer Oriented" },
    ],
  },
];

export const STRENGTH_OPTIONS: string[] = [
  "Discipline",
  "Data Analytics",
  "Leadership",
  "Problem Solving Oriented",
  "Critical Thinking",
  "Good Communication",
  "Coordination & Collaboration",
  "Teamwork",
  "Open Minded",
  "Confidence (Percaya Diri)",
  "Tegas (Assertive)",
  "Loyal & Committed",
  "Execution & Action Oriented",
  "Good Relationship",
  "Customer Oriented",
  "Mastery of Job / Technical Knowledge",
  "Creativity & Innovation",
  "Time Management",
  "Adaptability",
  "Integrity",
];

export const WEAKNESS_OPTIONS: string[] = [
  "Conceptual Thinking",
  "Leadership & Managerial Skill",
  "Attention to Detail",
  "Data Analytics & Evaluasi Data",
  "Wawasan Ruang Lingkup Pekerjaan",
  "Perencanaan Kerja (Planning)",
  "Strategic Thinking",
  "Kontrol & Evaluasi Hasil Kerja",
  "Communication & Presentation Skill",
  "Confidence (Kepercayaan Diri)",
  "Time Management",
  "Cross-Functional Coordination",
  "Problem Solving & Root Cause Analysis",
  "Decision Making",
  "Stakeholder Management",
  "Technical Depth",
  "Proactive & Initiative",
  "Systematic Delivery",
  "Customer Orientation",
  "Innovation & Creativity",
];

export const ALL_CRITERIA_KEYS = PANELIST_DIMENSIONS.flatMap((d) =>
  d.criteria.map((c) => c.key)
);

export function ratingValueToLabel(val: number): string {
  if (val >= 3.5) return "Baik Sekali";
  if (val >= 2.5) return "Baik";
  if (val >= 1.5) return "Cukup";
  return "Kurang";
}
