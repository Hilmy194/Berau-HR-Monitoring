"use client";

import { useRouter } from "next/navigation";

export function SuccessorTargetSelect({
  currentTargetId,
  options,
}: {
  currentTargetId: string;
  options: Array<{
    id: string;
    incumbentName: string;
    positionTitle: string;
    golongan?: string;
  }>;
}) {
  const router = useRouter();

  return (
    <select
      defaultValue={currentTargetId}
      onChange={(e) => {
        const url = new URL(window.location.href);
        url.searchParams.set("mode", "successor");
        url.searchParams.set("incumbent", e.target.value);
        url.searchParams.delete("analyze");
        router.push(`${url.pathname}${url.search}`);
      }}
      className="h-9 rounded-xl border border-slate-200 bg-slate-50/80 px-3 text-xs font-semibold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-purple-500"
    >
      {options.map((t) => (
        <option key={t.id} value={t.id}>
          {t.incumbentName} — {t.positionTitle} ({t.golongan ?? "-"})
        </option>
      ))}
    </select>
  );
}

export function SuccessorReadinessSelect({
  readinessFilter,
}: {
  readinessFilter: string;
}) {
  const router = useRouter();

  return (
    <select
      defaultValue={readinessFilter}
      onChange={(e) => {
        const url = new URL(window.location.href);
        url.searchParams.set("mode", "successor");
        url.searchParams.set("readiness", e.target.value);
        router.push(`${url.pathname}${url.search}`);
      }}
      className="h-9 rounded-xl border border-slate-200 bg-slate-50/80 px-2.5 text-xs font-medium text-slate-700"
    >
      <option value="ALL">Semua Kesiapan</option>
      <option value="READY_NOW">Hanya Ready Now</option>
      <option value="READY_LATER">Hanya Ready Later</option>
    </select>
  );
}
