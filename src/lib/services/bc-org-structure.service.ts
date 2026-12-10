import rawData from "../../../data/bc-org-structure-update.json";

export type BcOrgLevel =
  | "DIRECTORATE"
  | "DIVISION"
  | "SUB_DIVISION"
  | "DEPARTMENT"
  | "SECTION"
  | "UNIT";

export interface BcOrgRecord {
  row: number;
  nik: string;
  name: string;
  isVacant: boolean;
  bu: string;
  company: string;
  directorate: string;
  division: string;
  subDivision: string;
  department: string;
  section: string;
  unit: string;
  position: string;
  costCenterTravel: string;
  costCenterPayroll: string;
  isHead: boolean;
}

export interface BcOrgPositionNode {
  id: string;
  nik: string;
  name: string;
  isVacant: boolean;
  isHead: boolean;
  position: string;
  bu: string;
  company: string;
  costCenterTravel: string;
  costCenterPayroll: string;
  directorate: string;
  division: string;
  subDivision: string;
  department: string;
  section: string;
  unit: string;
}

export interface BcOrgUnitNode {
  id: string;
  name: string;
  level: BcOrgLevel;
  levelLabel: string;
  totalPositions: number;
  filledPositions: number;
  vacantPositions: number;
  headCount: number;
  positions: BcOrgPositionNode[];
  children: BcOrgUnitNode[];
}

export interface BcOrgStructureData {
  sourceFile: string;
  sheet: string;
  updatedAt: string;
  hierarchyOrder: string[];
  totalPositions: number;
  filledPositions: number;
  vacantPositions: number;
  totalDirectorates: number;
  totalDivisions: number;
  totalSubDivisions: number;
  totalDepartments: number;
  totalSections: number;
  totalUnits: number;
  directorateOptions: string[];
  buOptions: string[];
  roots: BcOrgUnitNode[];
}

const LEVEL_META: Array<{
  field: keyof Pick<
    BcOrgRecord,
    "directorate" | "division" | "subDivision" | "department" | "section" | "unit"
  >;
  level: BcOrgLevel;
  label: string;
}> = [
  { field: "directorate", level: "DIRECTORATE", label: "Directorate" },
  { field: "division", level: "DIVISION", label: "Division" },
  { field: "subDivision", level: "SUB_DIVISION", label: "Sub Division" },
  { field: "department", level: "DEPARTMENT", label: "Department" },
  { field: "section", level: "SECTION", label: "Section" },
  { field: "unit", level: "UNIT", label: "Unit" },
];

interface MutableUnitNode {
  id: string;
  name: string;
  level: BcOrgLevel;
  levelLabel: string;
  positions: BcOrgPositionNode[];
  childrenMap: Map<string, MutableUnitNode>;
}

function finalizeNode(node: MutableUnitNode): BcOrgUnitNode {
  const children = Array.from(node.childrenMap.values())
    .map(finalizeNode)
    .sort((a, b) => a.name.localeCompare(b.name));

  const positions = [...node.positions].sort((a, b) => {
    if (a.isHead !== b.isHead) return a.isHead ? -1 : 1;
    if (a.isVacant !== b.isVacant) return a.isVacant ? 1 : -1;
    const posCmp = a.position.localeCompare(b.position);
    return posCmp !== 0 ? posCmp : a.name.localeCompare(b.name);
  });

  const ownFilled = positions.filter((p) => !p.isVacant).length;
  const ownVacant = positions.filter((p) => p.isVacant).length;
  const ownHeads = positions.filter((p) => p.isHead).length;

  const totalPositions =
    positions.length + children.reduce((acc, c) => acc + c.totalPositions, 0);
  const filledPositions =
    ownFilled + children.reduce((acc, c) => acc + c.filledPositions, 0);
  const vacantPositions =
    ownVacant + children.reduce((acc, c) => acc + c.vacantPositions, 0);
  const headCount =
    ownHeads + children.reduce((acc, c) => acc + c.headCount, 0);

  return {
    id: node.id,
    name: node.name,
    level: node.level,
    levelLabel: node.levelLabel,
    totalPositions,
    filledPositions,
    vacantPositions,
    headCount,
    positions,
    children,
  };
}

export function getBcOrgStructure(): BcOrgStructureData {
  const payload = rawData as {
    sourceFile: string;
    sheet: string;
    updatedAt: string;
    hierarchyOrder: string[];
    records: BcOrgRecord[];
  };

  const rootMap = new Map<string, MutableUnitNode>();
  const directorateSet = new Set<string>();
  const divisionSet = new Set<string>();
  const subDivisionSet = new Set<string>();
  const departmentSet = new Set<string>();
  const sectionSet = new Set<string>();
  const unitSet = new Set<string>();
  const buSet = new Set<string>();

  for (const rec of payload.records) {
    const dirName = rec.directorate || "(Tanpa Direktorat)";
    directorateSet.add(dirName);
    if (rec.division) divisionSet.add(`${dirName}::${rec.division}`);
    if (rec.subDivision) subDivisionSet.add(`${dirName}::${rec.division}::${rec.subDivision}`);
    if (rec.department) departmentSet.add(`${dirName}::${rec.division}::${rec.subDivision}::${rec.department}`);
    if (rec.section) sectionSet.add(`${dirName}::${rec.division}::${rec.subDivision}::${rec.department}::${rec.section}`);
    if (rec.unit) unitSet.add(`${dirName}::${rec.division}::${rec.subDivision}::${rec.department}::${rec.section}::${rec.unit}`);
    if (rec.bu) buSet.add(rec.bu);

    // Ensure Directorate root exists
    let current: MutableUnitNode | undefined = rootMap.get(dirName);
    if (!current) {
      current = {
        id: `dir::${dirName}`,
        name: dirName,
        level: "DIRECTORATE",
        levelLabel: "Directorate",
        positions: [],
        childrenMap: new Map(),
      };
      rootMap.set(dirName, current);
    }

    // Walk remaining non-empty levels (Division -> Sub Division -> Department -> Section -> Unit)
    for (let i = 1; i < LEVEL_META.length; i++) {
      const meta = LEVEL_META[i];
      const val = rec[meta.field];
      if (!val) continue;

      const key = `${meta.level}::${val}`;
      let next: MutableUnitNode | undefined = current.childrenMap.get(key);
      if (!next) {
        next = {
          id: `${current.id}/${key}`,
          name: val,
          level: meta.level,
          levelLabel: meta.label,
          positions: [],
          childrenMap: new Map(),
        };
        current.childrenMap.set(key, next);
      }
      current = next;
    }

    current.positions.push({
      id: `pos-${rec.row}-${rec.nik || "vacant"}`,
      nik: rec.nik,
      name: rec.name,
      isVacant: rec.isVacant,
      isHead: rec.isHead,
      position: rec.position,
      bu: rec.bu,
      company: rec.company,
      costCenterTravel: rec.costCenterTravel,
      costCenterPayroll: rec.costCenterPayroll,
      directorate: dirName,
      division: rec.division,
      subDivision: rec.subDivision,
      department: rec.department,
      section: rec.section,
      unit: rec.unit,
    });
  }

  const roots = Array.from(rootMap.values())
    .map(finalizeNode)
    .sort((a, b) => b.totalPositions - a.totalPositions);

  const totalPositions = payload.records.length;
  const vacantPositions = payload.records.filter((r) => r.isVacant).length;
  const filledPositions = totalPositions - vacantPositions;

  return {
    sourceFile: payload.sourceFile,
    sheet: payload.sheet,
    updatedAt: payload.updatedAt,
    hierarchyOrder: payload.hierarchyOrder,
    totalPositions,
    filledPositions,
    vacantPositions,
    totalDirectorates: directorateSet.size,
    totalDivisions: divisionSet.size,
    totalSubDivisions: subDivisionSet.size,
    totalDepartments: departmentSet.size,
    totalSections: sectionSet.size,
    totalUnits: unitSet.size,
    directorateOptions: Array.from(directorateSet).sort(),
    buOptions: Array.from(buSet).sort(),
    roots,
  };
}
