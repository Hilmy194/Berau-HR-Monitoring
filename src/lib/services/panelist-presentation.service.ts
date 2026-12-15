import { prisma } from "@/lib/prisma";
import { sendHarmoniEmail } from "@/lib/services/email/email.service";
import {
  PANELIST_DIMENSIONS,
  ratingValueToLabel,
} from "@/lib/panelist-coaching-criteria";
import {
  computeScoresSummary,
  normalizeParticipantKey,
} from "@/lib/services/panelist-coaching.service";

export const PRESENTATION_TYPES = [
  "Coaching",
  "Assessment",
  "Promotion",
  "Promotion to Permanent",
  "Promotion to Manager",
  "Promotion to Superintendent",
  "Promotion to Supervisor",
  "Mid Evaluation Program",
  "Final Evaluation Program",
  "Lainnya",
] as const;

export interface AssignedPanelistInput {
  nik?: string;
  name: string;
  email?: string;
}

export interface CategoryAiSummaryItem {
  id: string;
  title: string;
  average: number;
  summary: string;
}

export interface PresentationAiSummaryView {
  sessionId: string;
  evaluationCount: number;
  overallAverage: number;
  overallSummary: string;
  categorySummaries: CategoryAiSummaryItem[];
  strengthsSummary: string;
  weaknessSummary: string;
  recommendation: string;
  modelUsed: string | null;
  updatedAt: string;
}

export interface PresentationAssignmentView {
  id: string;
  panelistNik: string | null;
  panelistName: string;
  panelistEmail: string | null;
  status: string;
  emailSent: boolean;
  emailSentAt: string | null;
  emailError: string | null;
  submittedAt: string | null;
}

export interface PresentationEvaluationView {
  id: string;
  presentationDate: string;
  panelistName: string;
  panelistEmail: string | null;
  scores: Record<string, number>;
  averageScore: number;
  dimensionAverages: Record<string, number>;
  strength: string;
  weakness: string;
  conclusion: string;
  additionalNote: string;
  createdAt: string;
}

export interface PresentationSessionSummary {
  id: string;
  participantName: string;
  participantNik: string | null;
  participantDept: string;
  presentationType: string;
  title: string | null;
  presentationDate: string;
  presentationTime: string | null;
  location: string | null;
  status: string;
  finalResult: string | null;
  voteBreakdown: string;
  createdByName: string | null;
  assignedCount: number;
  submittedCount: number;
  overallAverage: number;
  ratingLabel: string;
  dimensionAverages: Array<{ id: string; title: string; average: number }>;
  majorityConclusion: string;
  assignments: PresentationAssignmentView[];
  hasAiSummary: boolean;
}

export interface PresentationSessionDetail extends PresentationSessionSummary {
  questionAverages: Array<{
    key: string;
    label: string;
    dimensionId: string;
    average: number;
  }>;
  evaluations: PresentationEvaluationView[];
  aiSummary: PresentationAiSummaryView | null;
}

function computeMajorityConclusion(conclusions: string[]): string {
  if (conclusions.length === 0) return "Menunggu Penilaian";
  let passed = 0;
  let needReview = 0;
  let notPassed = 0;
  for (const raw of conclusions) {
    const c = raw.toLowerCase();
    if (c.includes("tidak lolos") || c.includes("not passed")) notPassed++;
    else if (c.includes("mengulang") || c.includes("need review")) needReview++;
    else passed++;
  }
  if (notPassed > passed && notPassed >= needReview) {
    return "Tidak Lolos Presentasi (Not Passed)";
  }
  if (needReview > passed && needReview > notPassed) {
    return "Mengulang Presentasi (Need Review)";
  }
  return "Lolos Presentasi (Passed)";
}

function computeVoteBreakdown(conclusions: string[]): string {
  if (conclusions.length === 0) return "";
  let passed = 0;
  let needReview = 0;
  let notPassed = 0;
  for (const raw of conclusions) {
    const c = raw.toLowerCase();
    if (c.includes("tidak lolos") || c.includes("not passed")) notPassed++;
    else if (c.includes("mengulang") || c.includes("need review")) needReview++;
    else passed++;
  }
  return [
    passed > 0 ? `${passed} Lolos` : "",
    needReview > 0 ? `${needReview} Mengulang` : "",
    notPassed > 0 ? `${notPassed} Tidak Lolos` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

function formatSessionSummary(session: {
  id: string;
  participantName: string;
  participantNik: string | null;
  participantDept: string;
  presentationType: string;
  title: string | null;
  presentationDate: Date;
  presentationTime: string | null;
  location: string | null;
  status: string;
  finalResult: string | null;
  createdByName: string | null;
  assignments: Array<{
    id: string;
    panelistNik: string | null;
    panelistName: string;
    panelistEmail: string | null;
    status: string;
    emailSent: boolean;
    emailSentAt: Date | null;
    emailError: string | null;
    submittedAt: Date | null;
  }>;
  evaluations: Array<{
    id: string;
    presentationDate: Date;
    panelistName: string;
    panelistEmail: string | null;
    scores: unknown;
    averageScore: number;
    dimensionAverages: unknown;
    strength: string | null;
    weakness: string | null;
    conclusion: string;
    additionalNote: string | null;
    createdAt: Date;
  }>;
  aiSummary: { id: string } | null;
}): PresentationSessionSummary {
  const submittedCount = session.evaluations.length;
  const overallAverage =
    submittedCount > 0
      ? Number(
          (
            session.evaluations.reduce((s, e) => s + e.averageScore, 0) /
            submittedCount
          ).toFixed(2)
        )
      : 0;

  const dimensionAverages = PANELIST_DIMENSIONS.map((dim) => {
    const vals = session.evaluations
      .map((e) => ((e.dimensionAverages as Record<string, number>) ?? {})[dim.id])
      .filter((v) => typeof v === "number" && v > 0);
    const avg =
      vals.length > 0
        ? Number((vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(2))
        : 0;
    return { id: dim.id, title: dim.title, average: avg };
  });

  return {
    id: session.id,
    participantName: session.participantName,
    participantNik: session.participantNik,
    participantDept: session.participantDept,
    presentationType: session.presentationType,
    title: session.title,
    presentationDate: session.presentationDate.toISOString().slice(0, 10),
    presentationTime: session.presentationTime ?? null,
    location: session.location ?? null,
    status: session.status,
    finalResult: session.finalResult ?? null,
    voteBreakdown: computeVoteBreakdown(session.evaluations.map((e) => e.conclusion)),
    createdByName: session.createdByName,
    assignedCount: session.assignments.length,
    submittedCount,
    overallAverage,
    ratingLabel: submittedCount > 0 ? ratingValueToLabel(overallAverage) : "-",
    dimensionAverages,
    majorityConclusion: computeMajorityConclusion(
      session.evaluations.map((e) => e.conclusion)
    ),
    assignments: session.assignments.map((a) => ({
      id: a.id,
      panelistNik: a.panelistNik,
      panelistName: a.panelistName,
      panelistEmail: a.panelistEmail,
      status: a.status,
      emailSent: a.emailSent,
      emailSentAt: a.emailSentAt ? a.emailSentAt.toISOString() : null,
      emailError: a.emailError,
      submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
    })),
    hasAiSummary: Boolean(session.aiSummary),
  };
}

export async function listPresentationSessions() {
  const sessions = await prisma.presentationSession.findMany({
    include: {
      assignments: { orderBy: { createdAt: "asc" } },
      evaluations: { orderBy: { createdAt: "desc" } },
      aiSummary: { select: { id: true } },
    },
    orderBy: [{ presentationDate: "desc" }, { createdAt: "desc" }],
  });

  return sessions.map(formatSessionSummary);
}

function buildPanelistAssignmentFilter(email?: string | null, name?: string | null) {
  const cleanEmail = (email || "").trim();
  const cleanName = (name || "").trim();
  const orFilters: Array<Record<string, unknown>> = [];
  if (cleanEmail) {
    orFilters.push({ panelistEmail: { equals: cleanEmail, mode: "insensitive" } });
  }
  if (cleanName) {
    orFilters.push({ panelistName: { equals: cleanName, mode: "insensitive" } });
  }
  return orFilters;
}

export async function hasPanelistAssignmentsForUser(
  email?: string | null,
  name?: string | null
): Promise<boolean> {
  const orFilters = buildPanelistAssignmentFilter(email, name);
  if (orFilters.length === 0) return false;
  const count = await prisma.presentationPanelistAssignment.count({
    where: { OR: orFilters },
  });
  return count > 0;
}

export async function listAssignedPresentationSessionsForPanelist(
  email?: string | null,
  name?: string | null
): Promise<PresentationSessionSummary[]> {
  const orFilters = buildPanelistAssignmentFilter(email, name);
  if (orFilters.length === 0) return [];

  const sessions = await prisma.presentationSession.findMany({
    where: {
      assignments: {
        some: { OR: orFilters },
      },
    },
    include: {
      assignments: { orderBy: { createdAt: "asc" } },
      evaluations: { orderBy: { createdAt: "desc" } },
      aiSummary: { select: { id: true } },
    },
    orderBy: [{ presentationDate: "desc" }, { createdAt: "desc" }],
  });

  return sessions.map(formatSessionSummary);
}

export async function getPresentationSessionDetail(
  sessionId: string
): Promise<PresentationSessionDetail | null> {
  const session = await prisma.presentationSession.findUnique({
    where: { id: sessionId },
    include: {
      assignments: { orderBy: { createdAt: "asc" } },
      evaluations: { orderBy: { createdAt: "desc" } },
      aiSummary: true,
    },
  });

  if (!session) return null;

  const base = formatSessionSummary(session);
  const questionAverages = PANELIST_DIMENSIONS.flatMap((dim) =>
    dim.criteria.map((crit) => {
      const vals = session.evaluations
        .map((e) => Number(((e.scores as Record<string, number>) ?? {})[crit.key]))
        .filter((v) => Number.isFinite(v) && v >= 1 && v <= 4);
      const average =
        vals.length > 0
          ? Number((vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(2))
          : 0;
      return {
        key: crit.key,
        label: crit.label,
        dimensionId: dim.id,
        average,
      };
    })
  );

  return {
    ...base,
    questionAverages,
    evaluations: session.evaluations.map((e) => ({
      id: e.id,
      presentationDate: e.presentationDate.toISOString().slice(0, 10),
      panelistName: e.panelistName,
      panelistEmail: e.panelistEmail,
      scores: (e.scores as Record<string, number>) ?? {},
      averageScore: e.averageScore,
      dimensionAverages: (e.dimensionAverages as Record<string, number>) ?? {},
      strength: e.strength ?? "",
      weakness: e.weakness ?? "",
      conclusion: e.conclusion,
      additionalNote: e.additionalNote ?? "",
      createdAt: e.createdAt.toISOString(),
    })),
    aiSummary: session.aiSummary
      ? {
          sessionId: session.aiSummary.sessionId,
          evaluationCount: session.aiSummary.evaluationCount,
          overallAverage: session.aiSummary.overallAverage,
          overallSummary: session.aiSummary.overallSummary,
          categorySummaries:
            (session.aiSummary.categorySummaries as unknown as CategoryAiSummaryItem[]) ??
            [],
          strengthsSummary: session.aiSummary.strengthsSummary,
          weaknessSummary: session.aiSummary.weaknessSummary,
          recommendation: session.aiSummary.recommendation,
          modelUsed: session.aiSummary.modelUsed,
          updatedAt: session.aiSummary.updatedAt.toISOString(),
        }
      : null,
  };
}

function detectTimeZoneOffset(rawTime?: string | null): {
  label: "WIB" | "WITA" | "WIT";
  offsetHours: number;
  offsetStr: string;
} {
  const upper = (rawTime || "").toUpperCase();
  if (/\bWIB\b/.test(upper)) {
    return { label: "WIB", offsetHours: 7, offsetStr: "+07:00" };
  }
  if (/\bWIT\b/.test(upper) && !/\bWITA\b/.test(upper)) {
    return { label: "WIT", offsetHours: 9, offsetStr: "+09:00" };
  }
  return { label: "WITA", offsetHours: 8, offsetStr: "+08:00" };
}

function formatPresentationTimeDisplay(rawTime?: string | null): string {
  const trimmed = (rawTime || "").trim();
  if (!trimmed) return "";

  const matches = trimmed.match(/(\d{1,2})[:.](\d{2})/g);
  if (!matches || matches.length === 0) return trimmed;

  const tz = detectTimeZoneOffset(trimmed);
  const pad = (n: number) => String(n).padStart(2, "0");
  const shiftHm = (hm: string, deltaHours: number) => {
    const [hRaw, mRaw] = hm.split(/[:.]/).map((n) => parseInt(n, 10));
    const totalMin = ((hRaw + deltaHours + 24) % 24) * 60 + (Number.isFinite(mRaw) ? mRaw : 0);
    return `${pad(Math.floor(totalMin / 60))}:${pad(totalMin % 60)}`;
  };

  const baseRange = matches.length >= 2
    ? `${shiftHm(matches[0], 0)} - ${shiftHm(matches[1], 0)} ${tz.label}`
    : `${shiftHm(matches[0], 0)} ${tz.label}`;

  if (tz.label === "WIB") {
    const witaRange = matches.length >= 2
      ? `${shiftHm(matches[0], 1)} - ${shiftHm(matches[1], 1)} WITA`
      : `${shiftHm(matches[0], 1)} WITA`;
    return `${baseRange} (${witaRange})`;
  }
  if (tz.label === "WITA") {
    const wibRange = matches.length >= 2
      ? `${shiftHm(matches[0], -1)} - ${shiftHm(matches[1], -1)} WIB`
      : `${shiftHm(matches[0], -1)} WIB`;
    return `${baseRange} (${wibRange})`;
  }
  const wibRange = matches.length >= 2
    ? `${shiftHm(matches[0], -2)} - ${shiftHm(matches[1], -2)} WIB`
    : `${shiftHm(matches[0], -2)} WIB`;
  const witaRange = matches.length >= 2
    ? `${shiftHm(matches[0], -1)} - ${shiftHm(matches[1], -1)} WITA`
    : `${shiftHm(matches[0], -1)} WITA`;
  return `${baseRange} (${wibRange} / ${witaRange})`;
}

function buildPresentationCalendarInvite(input: {
  sessionId: string;
  participantName: string;
  participantDept: string;
  presentationType: string;
  title?: string | null;
  presentationDate: string;
  presentationTime?: string | null;
  location?: string | null;
  formUrl: string;
  attendeeEmails: string[];
}) {
  const datePart = input.presentationDate.slice(0, 10); // YYYY-MM-DD
  const timeMatches = (input.presentationTime || "").match(/(\d{1,2})[:.](\d{2})/g) || [];
  const parseHm = (hm: string) => {
    const [h, m] = hm.split(/[:.]/).map((n) => parseInt(n, 10));
    return {
      h: Number.isFinite(h) ? Math.max(0, Math.min(23, h)) : 9,
      m: Number.isFinite(m) ? Math.max(0, Math.min(59, m)) : 0,
    };
  };

  const startHm = timeMatches[0] ? parseHm(timeMatches[0]) : { h: 9, m: 0 };
  const endHm = timeMatches[1]
    ? parseHm(timeMatches[1])
    : { h: (startHm.h + 1) % 24, m: startHm.m };

  // Respect WIB (+07:00), WITA (+08:00), or WIT (+09:00) and convert to UTC (Z)
  const tz = detectTimeZoneOffset(input.presentationTime);
  const pad = (n: number) => String(n).padStart(2, "0");
  const startUtc = new Date(
    `${datePart}T${pad(startHm.h)}:${pad(startHm.m)}:00${tz.offsetStr}`
  );
  let endUtc = new Date(
    `${datePart}T${pad(endHm.h)}:${pad(endHm.m)}:00${tz.offsetStr}`
  );
  if (isNaN(endUtc.getTime()) || endUtc <= startUtc) {
    endUtc = new Date(startUtc.getTime() + 60 * 60 * 1000);
  }

  const toIcsUtc = (d: Date) =>
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;

  const dtStart = toIcsUtc(startUtc);
  const dtEnd = toIcsUtc(endUtc);
  const dtStamp = toIcsUtc(new Date());

  const summary = `Presentasi ${input.presentationType} - ${input.participantName}${input.title ? ` (${input.title})` : ""}`;
  const description = [
    `Penilaian Presentasi ${input.presentationType} di Harmoni`,
    `Peserta: ${input.participantName} (${input.participantDept})`,
    input.title ? `Topik: ${input.title}` : null,
    input.location ? `Lokasi: ${input.location}` : null,
    `Link Form Penilaian: ${input.formUrl}`,
  ]
    .filter(Boolean)
    .join("\\n");

  const escapeIcs = (v: string) =>
    v.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,");

  const organizerEmail =
    process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER || "harmoni@beraucoal.co.id";

  const attendeesLines = Array.from(
    new Set(input.attendeeEmails.map((e) => e.trim().toLowerCase()).filter((e) => e.includes("@")))
  ).map((email) => `ATTENDEE;CN=${email};RSVP=TRUE;PARTSTAT=NEEDS-ACTION:mailto:${email}`);

  const icsContent = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Harmoni HR//Berau Coal//ID",
    "CALSCALE:GREGORIAN",
    "METHOD:REQUEST",
    "BEGIN:VEVENT",
    `UID:harmoni-pres-${input.sessionId}@beraucoal.co.id`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcs(summary)}`,
    `DESCRIPTION:${escapeIcs(description)}`,
    `LOCATION:${escapeIcs(input.location || "Online / Ruang Meeting")}`,
    `ORGANIZER;CN=Harmoni HR:mailto:${organizerEmail}`,
    ...attendeesLines,
    "STATUS:CONFIRMED",
    "SEQUENCE:0",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const gcalParams = new URLSearchParams({
    action: "TEMPLATE",
    text: summary,
    dates: `${dtStart}/${dtEnd}`,
    details: `Penilaian Presentasi ${input.presentationType} - ${input.participantName}\nLink Form Penilaian: ${input.formUrl}`,
    location: input.location || "",
  });

  return {
    icsContent,
    googleCalendarUrl: `https://calendar.google.com/calendar/render?${gcalParams.toString()}`,
  };
}

async function sendPanelistAssignmentEmails(params: {
  session: {
    id: string;
    participantName: string;
    participantDept: string;
    presentationType: string;
    title: string | null;
    presentationDate: Date;
    presentationTime: string | null;
    location: string | null;
  };
  assignments: Array<{
    id: string;
    panelistName: string;
    panelistEmail: string | null;
  }>;
  allAttendeeEmails: string[];
  baseUrl?: string;
}) {
  const { session, assignments, allAttendeeEmails, baseUrl } = params;
  const appUrl =
    baseUrl ||
    process.env.HARMONI_URL ||
    process.env.NEXTAUTH_URL ||
    "http://localhost:3000";
  const baseAppUrl = appUrl.replace(/\/$/, "");
  const formattedDate = session.presentationDate.toISOString().slice(0, 10);

  return Promise.all(
    assignments.map(async (assignment) => {
      if (!assignment.panelistEmail || !assignment.panelistEmail.includes("@")) {
        await prisma.presentationPanelistAssignment.update({
          where: { id: assignment.id },
          data: {
            emailSent: false,
            emailError: "Email panelist tidak tersedia di Data Karyawan",
          },
        });
        return { name: assignment.panelistName, sent: false, reason: "No email" };
      }

      const formUrl = `${baseAppUrl}/panelist-scoring?sessionId=${session.id}&expectedEmail=${encodeURIComponent(assignment.panelistEmail.trim().toLowerCase())}`;
      const calendarInvite = buildPresentationCalendarInvite({
        sessionId: session.id,
        participantName: session.participantName,
        participantDept: session.participantDept,
        presentationType: session.presentationType,
        title: session.title,
        presentationDate: formattedDate,
        presentationTime: session.presentationTime,
        location: session.location,
        formUrl,
        attendeeEmails: allAttendeeEmails,
      });

      const subject = `[Harmoni] Undangan Penilaian Presentasi (${session.presentationType}) — ${session.participantName}`;
      const html = `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1e293b; max-width: 600px;">
          <h2 style="color: #065f46; margin-bottom: 8px;">Penugasan Panelist Penilaian Presentasi</h2>
          <p>Halo <strong>${assignment.panelistName}</strong>,</p>
          <p>Anda ditunjuk sebagai <strong>Panelist</strong> untuk menilai presentasi karyawan berikut di sistem <strong>Harmoni</strong>:</p>
          <table style="border-collapse: collapse; width: 100%; margin: 12px 0; background: #f8fafc; border: 1px solid #e2e8f0;">
            <tr><td style="padding: 8px 12px; font-weight: bold;">Nama Peserta</td><td style="padding: 8px 12px;">${session.participantName}</td></tr>
            <tr><td style="padding: 8px 12px; font-weight: bold;">Departemen</td><td style="padding: 8px 12px;">${session.participantDept}</td></tr>
            <tr><td style="padding: 8px 12px; font-weight: bold;">Jenis Presentasi</td><td style="padding: 8px 12px;">${session.presentationType}</td></tr>
            ${session.title ? `<tr><td style="padding: 8px 12px; font-weight: bold;">Topik</td><td style="padding: 8px 12px;">${session.title}</td></tr>` : ""}
            <tr><td style="padding: 8px 12px; font-weight: bold;">Tanggal Presentasi</td><td style="padding: 8px 12px;">${formattedDate}</td></tr>
            ${session.presentationTime ? `<tr><td style="padding: 8px 12px; font-weight: bold;">Jam Presentasi</td><td style="padding: 8px 12px;">${formatPresentationTimeDisplay(session.presentationTime)}</td></tr>` : ""}
            ${session.location ? `<tr><td style="padding: 8px 12px; font-weight: bold;">Lokasi / Link</td><td style="padding: 8px 12px;">${session.location}</td></tr>` : ""}
          </table>
          <p>Silakan buka menu <strong>Presentation</strong> di Harmoni dan isi form penilaian pada tautan berikut:</p>
          <p style="margin: 18px 0;">
            <a href="${formUrl}" style="display: inline-block; background: #059669; color: #ffffff; padding: 10px 18px; text-decoration: none; border-radius: 8px; font-weight: bold; margin-right: 8px;">
              Isi Form Penilaian Panelist
            </a>
            <a href="${calendarInvite.googleCalendarUrl}" style="display: inline-block; background: #ffffff; color: #065f46; border: 1px solid #059669; padding: 9px 16px; text-decoration: none; border-radius: 8px; font-weight: bold;">
              + Tambah ke Google Calendar
            </a>
          </p>
          <p style="font-size: 12px; color: #64748b;">Link langsung: <a href="${formUrl}">${formUrl}</a></p>
        </div>
      `;

      if (process.env.DISABLE_PANELIST_EMAIL === "true") {
        await prisma.presentationPanelistAssignment.update({
          where: { id: assignment.id },
          data: {
            emailSent: false,
            emailError: "Pengiriman email panelist dinonaktifkan sementara (mode testing)",
          },
        });
        return { name: assignment.panelistName, sent: false, reason: "Disabled for testing" };
      }

      const res = await sendHarmoniEmail({
        to: assignment.panelistEmail,
        subject,
        html,
        icalEvent: {
          filename: "presentation-invite.ics",
          method: "REQUEST",
          content: calendarInvite.icsContent,
        },
      });

      await prisma.presentationPanelistAssignment.update({
        where: { id: assignment.id },
        data: {
          emailSent: res.success,
          emailSentAt: res.success ? new Date() : null,
          emailError: res.success ? null : (res.error || "Gagal kirim email"),
        },
      });

      return {
        name: assignment.panelistName,
        email: assignment.panelistEmail,
        sent: res.success,
        reason: res.success ? undefined : res.error,
      };
    })
  );
}

export async function createPresentationSessionAndNotify(input: {
  participantName: string;
  participantNik?: string;
  participantEmail?: string;
  participantDept: string;
  presentationType: string;
  title?: string;
  presentationDate: string;
  presentationTime?: string;
  location?: string;
  panelists: AssignedPanelistInput[];
  createdById?: string;
  createdByName?: string;
  baseUrl?: string;
}) {
  const session = await prisma.presentationSession.create({
    data: {
      participantName: input.participantName.trim(),
      participantNik: input.participantNik?.trim() || null,
      participantDept: input.participantDept.trim() || "-",
      presentationType: input.presentationType.trim() || "Coaching",
      title: input.title?.trim() || null,
      presentationDate: new Date(input.presentationDate),
      presentationTime: input.presentationTime?.trim() || null,
      location: input.location?.trim() || null,
      status: "OPEN",
      createdById: input.createdById ?? null,
      createdByName: input.createdByName ?? null,
      assignments: {
        create: input.panelists.map((p) => ({
          panelistNik: p.nik?.trim() || null,
          panelistName: p.name.trim(),
          panelistEmail: p.email?.trim() || null,
          status: "PENDING",
        })),
      },
    },
    include: { assignments: true },
  });

  const emailResults = await sendPanelistAssignmentEmails({
    session,
    assignments: session.assignments,
    allAttendeeEmails: [
      ...session.assignments.map((a) => a.panelistEmail || "").filter(Boolean),
      ...(input.participantEmail ? [input.participantEmail] : []),
    ],
    baseUrl: input.baseUrl,
  });

  return { sessionId: session.id, emailResults };
}

export async function submitPresentationEvaluation(input: {
  sessionId?: string;
  presentationDate: string;
  panelistName: string;
  panelistNik?: string;
  panelistEmail?: string;
  participantName: string;
  participantDept: string;
  scores: Record<string, number>;
  strength?: string;
  weakness?: string;
  conclusion: string;
  additionalNote?: string;
  submittedById?: string;
}) {
  const { averageScore, dimensionAverages } = computeScoresSummary(input.scores);
  const participantName = input.participantName.trim();
  const participantKey = normalizeParticipantKey(participantName);
  const cleanNik = input.panelistNik?.trim() || "";
  const rawNote = input.additionalNote?.trim() || "";
  const combinedNote = cleanNik
    ? rawNote
      ? `NIK Panelist: ${cleanNik} | ${rawNote}`
      : `NIK Panelist: ${cleanNik}`
    : rawNote || null;

  const created = await prisma.panelistCoachingEvaluation.create({
    data: {
      sessionId: input.sessionId || null,
      presentationDate: new Date(input.presentationDate),
      panelistName: input.panelistName.trim(),
      panelistEmail: input.panelistEmail?.trim() || null,
      participantName,
      participantKey,
      participantDept: input.participantDept.trim() || "-",
      scores: input.scores,
      averageScore,
      dimensionAverages,
      strength: input.strength?.trim() || null,
      weakness: input.weakness?.trim() || null,
      conclusion: input.conclusion.trim(),
      additionalNote: combinedNote,
      submittedById: input.submittedById ?? null,
    },
  });

  if (input.sessionId) {
    const assignments = await prisma.presentationPanelistAssignment.findMany({
      where: { sessionId: input.sessionId },
    });
    const normPanelist = input.panelistName.trim().toLowerCase();
    const normEmail = (input.panelistEmail || "").trim().toLowerCase();

    const matched = assignments.find(
      (a) =>
        (cleanNik && (a.panelistNik || "").trim() === cleanNik) ||
        (normEmail && (a.panelistEmail || "").toLowerCase() === normEmail) ||
        a.panelistName.trim().toLowerCase() === normPanelist
    );

    if (matched) {
      await prisma.presentationPanelistAssignment.update({
        where: { id: matched.id },
        data: { status: "SUBMITTED", submittedAt: new Date() },
      });
    }

    const updatedAssignments = await prisma.presentationPanelistAssignment.findMany({
      where: { sessionId: input.sessionId },
    });
    if (
      updatedAssignments.length > 0 &&
      updatedAssignments.every((a) => a.status === "SUBMITTED")
    ) {
      await prisma.presentationSession.update({
        where: { id: input.sessionId },
        data: { status: "COMPLETED" },
      });
    }
  }

  return created;
}

function buildDeterministicSessionAiSummary(
  detail: PresentationSessionDetail
): Omit<PresentationAiSummaryView, "updatedAt"> {
  const categorySummaries: CategoryAiSummaryItem[] = detail.dimensionAverages.map(
    (dim) => ({
      id: dim.id,
      title: dim.title,
      average: dim.average,
      summary: `Performa ${dim.title.replace(/^\d+\.\s*/, "")} berada pada kategori ${ratingValueToLabel(dim.average)} (${dim.average.toFixed(2)}/4.00).`,
    })
  );

  const sorted = [...detail.dimensionAverages].sort((a, b) => b.average - a.average);
  const top = sorted[0];
  const low = sorted[sorted.length - 1];

  const countTags = (vals: Array<string | null | undefined>) => {
    const freq = new Map<string, number>();
    for (const v of vals) {
      for (const raw of (v || "").split(/[,;\n]+/)) {
        const tag = raw.trim();
        if (tag) freq.set(tag, (freq.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(freq.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([tag]) => tag);
  };
  const strengths = countTags(detail.evaluations.map((e) => e.strength)).slice(0, 3);
  const weaknesses = countTags(detail.evaluations.map((e) => e.weakness)).slice(0, 3);
  const notes = detail.evaluations
    .filter((e) => e.additionalNote && e.additionalNote.trim())
    .map((e) => `${e.panelistName}: ${e.additionalNote.trim()}`);

  categorySummaries.push({
    id: "__notes__",
    title: "Kesimpulan Catatan Tambahan Panelis",
    average: 0,
    summary:
      notes.length > 0
        ? `• ${notes.join("\n• ")}`
        : "Tidak ada catatan tambahan opsional dari panelis.",
  });

  return {
    sessionId: detail.id,
    evaluationCount: detail.submittedCount,
    overallAverage: detail.overallAverage,
    overallSummary: [
      `• Yang harus dipertahankan: keunggulan pada ${top?.title ?? "aspek utama"} untuk menjaga kualitas eksekusi kerja.`,
      `• Kontribusi ke depan: kandidat mampu mendorong efektivitas dan pencapaian target di ${detail.participantDept}.`,
      `• Tindak lanjut: fokuskan pendampingan terarah pada ${low?.title ?? "area prioritas"} agar performa semakin seimbang.`,
    ].join("\n"),
    categorySummaries,
    strengthsSummary:
      strengths.length > 0
        ? strengths.map((s) => `• ${s}`).join("\n")
        : `• Konsisten baik pada ${top?.title ?? "aspek utama"}`,
    weaknessSummary:
      weaknesses.length > 0
        ? weaknesses.map((w) => `• ${w}`).join("\n")
        : `• Penguatan lanjutan pada ${low?.title ?? "area prioritas"}`,
    recommendation: "-",
    modelUsed: "deterministic-fallback",
  };
}

export async function generateSessionAiSummary(
  sessionId: string
): Promise<PresentationAiSummaryView> {
  const detail = await getPresentationSessionDetail(sessionId);
  if (!detail) {
    throw new Error("Sesi presentasi tidak ditemukan.");
  }
  if (detail.submittedCount === 0) {
    throw new Error("Belum ada penilaian panelist yang masuk untuk sesi ini.");
  }

  let parsed: Omit<PresentationAiSummaryView, "updatedAt"> | null = null;
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const geminiModel = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";

  if (geminiKey) {
    try {
      const panelistDetailsText = detail.evaluations
        .map((e, i) => {
          const scoreRecord = (e.scores || {}) as Record<string, number>;
          const dimBreakdown = PANELIST_DIMENSIONS.map((dim) => {
            const vals = dim.criteria
              .map((c) => Number(scoreRecord[c.key]))
              .filter((v) => Number.isFinite(v) && v >= 1 && v <= 4);
            const avg = vals.length
              ? (vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(2)
              : "-";
            return `${dim.id}=${avg}`;
          }).join(", ");
          return `${i + 1}. ${e.panelistName} (Rata-rata ${e.averageScore.toFixed(2)}/4.00 · ${e.conclusion} · Per Kategori: ${dimBreakdown})
   - Kekuatan: ${e.strength || "-"}
   - Area Pengembangan: ${e.weakness || "-"}
   - Catatan Tambahan: ${e.additionalNote || "-"}`;
        })
        .join("\n");

      const countTagEntries = (vals: Array<string | null | undefined>) => {
        const freq = new Map<string, number>();
        for (const v of vals) {
          for (const raw of (v || "").split(/[,;\n]+/)) {
            const tag = raw.trim();
            if (tag) freq.set(tag, (freq.get(tag) ?? 0) + 1);
          }
        }
        return Array.from(freq.entries()).sort((a, b) => b[1] - a[1]);
      };
      const allStrengthEntries = countTagEntries(detail.evaluations.map((e) => e.strength));
      const allWeaknessEntries = countTagEntries(detail.evaluations.map((e) => e.weakness));

      const prompt = `Anda adalah HR Talent & Assessment Analyst PT Berau Coal.
Tugas Anda menyusun ringkasan eksekutif hasil penilaian presentasi peserta secara objektif, tajam, dan actionable berdasarkan data panelist berikut.

[KONTEKS PRESENTASI]
- Nama Peserta: ${detail.participantName}
- Departemen: ${detail.participantDept}
- Jenis Presentasi: ${detail.presentationType}
- Topik / Judul: ${detail.title || "-"}
- Tanggal Presentasi: ${detail.presentationDate}
- Jumlah Panelist Menilai: ${detail.submittedCount} orang
- Skala Penilaian: 1 = Kurang, 2 = Cukup, 3 = Baik, 4 = Baik Sekali
- Rata-rata Skor Keseluruhan: ${detail.overallAverage.toFixed(2)} / 4.00 (${detail.ratingLabel})
- Kesimpulan Mayoritas: ${detail.majorityConclusion}

[RATA-RATA GABUNGAN 5 KATEGORI]
${detail.dimensionAverages.map((d) => `- ${d.id} (${d.title}): ${d.average.toFixed(2)} / 4.00`).join("\n")}

[RATA-RATA PER BUTIR PERTANYAAN (1.1 - 5.5)]
${detail.questionAverages.map((q) => `- ${q.label}: ${q.average.toFixed(2)} / 4.00`).join("\n")}

[CATATAN TEKS STRENGTH DARI PANELIS]
${detail.evaluations.filter((e) => e.strength?.trim()).length > 0 ? detail.evaluations.filter((e) => e.strength?.trim()).map((e) => `- ${e.panelistName}: ${e.strength!.trim()}`).join("\n") : "- (Belum ada catatan strength dari panelis)"}

[CATATAN TEKS AREA PENGEMBANGAN DARI PANELIS]
${detail.evaluations.filter((e) => e.weakness?.trim()).length > 0 ? detail.evaluations.filter((e) => e.weakness?.trim()).map((e) => `- ${e.panelistName}: ${e.weakness!.trim()}`).join("\n") : "- (Belum ada catatan area pengembangan dari panelis)"}

[RINCIAN SKOR & CATATAN PER PANELIST]
${panelistDetailsText}

[ATURAN PENULISAN KETAT]
1. ANTI-HALUSINASI: Hanya gunakan fakta, angka, dan poin yang tertulis pada data di atas. Jangan mengarang proyek atau isu yang tidak disebut panelis.
2. FORMAT POIN-POIN RINGKAS: Gunakan format bullet ("• ...") yang ringkas dan to the point.
3. SUMMARY PER KATEGORI (PILGAN): Cukup 1 kalimat super ringkas per kategori yang langsung menyoroti inti performa (butir tertinggi/terlemah), tanpa mengulang judul kategori.
4. SUMMARY AKHIR & TINDAK LANJUT (overallSummary): Wajib berbentuk tepat 3 poin dengan masing-masing tepat 1 kalimat singkat, padat, dan jelas (tanpa bertele-tele atau mengulang angka):
   - "• Yang harus dipertahankan: ..." (1 kalimat singkat tentang keunggulan utama yang harus dijaga kandidat)
   - "• Kontribusi ke depan: ..." (1 kalimat singkat tentang kontribusi nyata yang dapat diberikan kandidat bagi tim/perusahaan ke depan)
   - "• Tindak lanjut: ..." (1 kalimat singkat tentang langkah tindak lanjut paling prioritas)
5. KEKUATAN UTAMA (strengthsSummary): Panelis mengisi dalam bentuk teks/kalimat bebas pada [CATATAN TEKS STRENGTH]. JANGAN menyalin kalimat panjangnya—EKSTRAK dan SIMPULKAN menjadi 1 sampai maksimal 3 poin inti SKILL/KOMPETENSI saja (jika hanya 1 atau 2 yang cocok, cukup tulis 1–2 poin; 2–4 kata per poin, contoh: "• Kepemimpinan & Disiplin", "• Analisa Data & Problem Solving"). Jika kosong, tulis "• Belum ada data kekuatan kualitatif dari panelis."
6. AREA PENGEMBANGAN (weaknessSummary): Panelis mengisi dalam bentuk teks/kalimat bebas pada [CATATAN TEKS AREA PENGEMBANGAN]. JANGAN menyalin kalimat panjangnya—EKSTRAK dan SIMPULKAN menjadi 1 sampai maksimal 3 poin inti SKILL PENGEMBANGAN saja (jika hanya 1 atau 2 yang cocok, cukup tulis 1–2 poin; 2–4 kata per poin, contoh: "• Pengambilan Keputusan", "• Conceptual Thinking").
   ATURAN ANTI-DUPLIKASI: Jangan memasukkan topik skill yang sama persis ke KEDUA kotak (Kekuatan Utama & Area Pengembangan). Jika ada panelis yang berbeda pendapat pada skill yang sama (misal satu panelis menyebut "Leadership" sebagai kekuatan sementara panelis lain menyebutnya sebagai pengembangan), tentukan penempatannya berdasarkan mayoritas panelis atau skor kategori terkait, dan hindari mengulang skill yang sama di kedua sisi. Jika kosong, tulis "• Belum ada data area pengembangan kualitatif dari panelis."
7. CATATAN OPSIONAL PANELIS: Rangkum kesimpulan dari catatan tambahan opsional para panelis (jika seluruhnya "-", tulis "Tidak ada catatan tambahan dari panelis.").

Kembalikan HANYA JSON valid tanpa markdown dengan struktur persis berikut:
{
  "overallSummary": "• Yang harus dipertahankan: ... (1 kalimat singkat, padat, jelas)\\n• Kontribusi ke depan: ... (1 kalimat singkat, padat, jelas)\\n• Tindak lanjut: ... (1 kalimat singkat, padat, jelas)",
  "categorySummaries": [
    { "id": "dim1", "summary": "1 kalimat ringkas untuk kategori 1." },
    { "id": "dim2", "summary": "1 kalimat ringkas untuk kategori 2." },
    { "id": "dim3", "summary": "1 kalimat ringkas untuk kategori 3." },
    { "id": "dim4", "summary": "1 kalimat ringkas untuk kategori 4." },
    { "id": "dim5", "summary": "1 kalimat ringkas untuk kategori 5." }
  ],
  "strengthsSummary": "• Kepemimpinan & Disiplin Kerja\\n• Analisa Data & Problem Solving\\n• Penguasaan Teknis Pekerjaan",
  "weaknessSummary": "• Pengambilan Keputusan & Evaluasi Data\\n• Kepemimpinan Manajerial",
  "recommendation": "-",
  "additionalNotesSummary": "Kesimpulan ringkas dari catatan opsional panelis (atau 'Tidak ada catatan tambahan dari panelis.' jika kosong)."
}`;

      const candidateModels = Array.from(
        new Set([
          geminiModel,
          "gemini-3.5-flash",
          "gemini-flash-latest",
          "gemini-flash-lite-latest",
          "gemini-3.1-flash-lite",
        ])
      );

      for (const modelCandidate of candidateModels) {
        if (parsed) break;
        for (let attempt = 1; attempt <= 2; attempt += 1) {
          try {
            const resp = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
                modelCandidate
              )}:generateContent?key=${encodeURIComponent(geminiKey)}`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "x-goog-api-key": geminiKey,
                },
                body: JSON.stringify({
                  contents: [{ parts: [{ text: prompt }] }],
                  generationConfig: {
                    temperature: 0.3,
                    responseMimeType: "application/json",
                  },
                }),
                signal: AbortSignal.timeout(30000),
              }
            );

            if (!resp.ok) {
              const errBody = await resp.text().catch(() => "");
              console.warn(
                `[PRESENTATION_AI_SUMMARY] ${modelCandidate} (attempt ${attempt}) error ${resp.status}:`,
                errBody.slice(0, 200)
              );
              if ((resp.status === 503 || resp.status === 429) && attempt === 1) {
                await new Promise((r) => setTimeout(r, 800));
                continue;
              }
              break;
            }

            const json = (await resp.json()) as {
              candidates?: Array<{
                content?: { parts?: Array<{ text?: string; thought?: boolean }> };
              }>;
            };
            const parts = json.candidates?.flatMap((c) => c.content?.parts ?? []) ?? [];
            const textPart =
              parts.find((p) => p.text && !p.thought) ?? parts.find((p) => p.text);
            const rawText = (textPart?.text ?? "")
              .replace(/^```(?:json)?\s*/i, "")
              .replace(/\s*```$/i, "")
              .trim();
            const aiObj = JSON.parse(rawText) as {
              overallSummary?: string;
              categorySummaries?: Array<{ id?: string; summary?: string }>;
              strengthsSummary?: string;
              weaknessSummary?: string;
              recommendation?: string;
              additionalNotesSummary?: string;
            };

            if (aiObj.overallSummary) {
              const catMap = new Map<string, string>();
              for (const item of aiObj.categorySummaries ?? []) {
                if (item.id && item.summary) catMap.set(item.id, item.summary);
              }

              const categorySummaries: CategoryAiSummaryItem[] =
                detail.dimensionAverages.map((d) => ({
                  id: d.id,
                  title: d.title,
                  average: d.average,
                  summary:
                    catMap.get(d.id) ||
                    `Performa kategori ini berada pada level ${ratingValueToLabel(d.average)} (${d.average.toFixed(2)}/4.00).`,
                }));

              if (aiObj.additionalNotesSummary) {
                categorySummaries.push({
                  id: "__notes__",
                  title: "Kesimpulan Catatan Tambahan Panelis",
                  average: 0,
                  summary: aiObj.additionalNotesSummary,
                });
              }

              parsed = {
                sessionId: detail.id,
                evaluationCount: detail.submittedCount,
                overallAverage: detail.overallAverage,
                overallSummary: aiObj.overallSummary,
                categorySummaries,
                strengthsSummary: aiObj.strengthsSummary || "-",
                weaknessSummary: aiObj.weaknessSummary || "-",
                recommendation: aiObj.recommendation || "-",
                modelUsed: modelCandidate,
              };
              break;
            }
          } catch (modelErr) {
            console.warn(`[PRESENTATION_AI_SUMMARY] ${modelCandidate} error:`, modelErr);
            break;
          }
        }
      }
    } catch (err) {
      console.warn("[PRESENTATION_AI_SUMMARY] Fallback to deterministic:", err);
    }
  }

  const finalSummary = parsed ?? buildDeterministicSessionAiSummary(detail);

  const saved = await prisma.presentationAiSummary.upsert({
    where: { sessionId: finalSummary.sessionId },
    create: {
      sessionId: finalSummary.sessionId,
      evaluationCount: finalSummary.evaluationCount,
      overallAverage: finalSummary.overallAverage,
      overallSummary: finalSummary.overallSummary,
      categorySummaries: finalSummary.categorySummaries as unknown as object,
      strengthsSummary: finalSummary.strengthsSummary,
      weaknessSummary: finalSummary.weaknessSummary,
      recommendation: finalSummary.recommendation,
      modelUsed: finalSummary.modelUsed,
    },
    update: {
      evaluationCount: finalSummary.evaluationCount,
      overallAverage: finalSummary.overallAverage,
      overallSummary: finalSummary.overallSummary,
      categorySummaries: finalSummary.categorySummaries as unknown as object,
      strengthsSummary: finalSummary.strengthsSummary,
      weaknessSummary: finalSummary.weaknessSummary,
      recommendation: finalSummary.recommendation,
      modelUsed: finalSummary.modelUsed,
    },
  });

  return {
    sessionId: saved.sessionId,
    evaluationCount: saved.evaluationCount,
    overallAverage: saved.overallAverage,
    overallSummary: saved.overallSummary,
    categorySummaries:
      (saved.categorySummaries as unknown as CategoryAiSummaryItem[]) ?? [],
    strengthsSummary: saved.strengthsSummary,
    weaknessSummary: saved.weaknessSummary,
    recommendation: saved.recommendation,
    modelUsed: saved.modelUsed,
    updatedAt: saved.updatedAt.toISOString(),
  };
}

export async function updatePresentationSession(
  sessionId: string,
  input: {
    participantName?: string;
    participantNik?: string | null;
    participantDept?: string;
    presentationType?: string;
    title?: string | null;
    presentationDate?: string;
    presentationTime?: string | null;
    location?: string | null;
    finalResult?: string | null;
    panelists?: AssignedPanelistInput[];
    baseUrl?: string;
  }
) {
  const updated = await prisma.presentationSession.update({
    where: { id: sessionId },
    data: {
      ...(input.participantName !== undefined ? { participantName: input.participantName.trim() } : {}),
      ...(input.participantNik !== undefined ? { participantNik: input.participantNik?.trim() || null } : {}),
      ...(input.participantDept !== undefined ? { participantDept: input.participantDept.trim() || "-" } : {}),
      ...(input.presentationType !== undefined ? { presentationType: input.presentationType.trim() } : {}),
      ...(input.title !== undefined ? { title: input.title?.trim() || null } : {}),
      ...(input.presentationDate ? { presentationDate: new Date(input.presentationDate) } : {}),
      ...(input.presentationTime !== undefined ? { presentationTime: input.presentationTime?.trim() || null } : {}),
      ...(input.location !== undefined ? { location: input.location?.trim() || null } : {}),
      ...(input.finalResult !== undefined ? { finalResult: input.finalResult?.trim() || null } : {}),
    },
  });

  if (Array.isArray(input.panelists)) {
    const existing = await prisma.presentationPanelistAssignment.findMany({
      where: { sessionId },
    });

    const normalize = (v?: string | null) => (v || "").trim().toLowerCase();
    const matchedExistingIds = new Set<string>();
    const assignmentsToNotify: Array<{
      id: string;
      panelistName: string;
      panelistEmail: string | null;
    }> = [];

    for (const p of input.panelists) {
      const pName = p.name.trim();
      if (!pName) continue;
      const pEmail = p.email?.trim() || null;
      const match = existing.find(
        (ex) =>
          !matchedExistingIds.has(ex.id) &&
          ((pEmail && normalize(ex.panelistEmail) === normalize(pEmail)) ||
            normalize(ex.panelistName) === normalize(pName))
      );

      if (match) {
        matchedExistingIds.add(match.id);
        const emailChanged = pEmail && normalize(match.panelistEmail) !== normalize(pEmail);
        const updatedAssignment = await prisma.presentationPanelistAssignment.update({
          where: { id: match.id },
          data: {
            panelistName: pName,
            panelistNik: p.nik?.trim() || match.panelistNik,
            panelistEmail: pEmail,
          },
        });
        if ((!match.emailSent || emailChanged) && match.status === "PENDING") {
          assignmentsToNotify.push(updatedAssignment);
        }
      } else {
        const createdAssignment = await prisma.presentationPanelistAssignment.create({
          data: {
            sessionId,
            panelistNik: p.nik?.trim() || null,
            panelistName: pName,
            panelistEmail: pEmail,
            status: "PENDING",
          },
        });
        assignmentsToNotify.push(createdAssignment);
      }
    }

    const toDeleteIds = existing
      .filter((ex) => !matchedExistingIds.has(ex.id))
      .map((ex) => ex.id);
    if (toDeleteIds.length > 0) {
      await prisma.presentationPanelistAssignment.deleteMany({
        where: { id: { in: toDeleteIds } },
      });
    }

    if (assignmentsToNotify.length > 0) {
      const currentAssignments = await prisma.presentationPanelistAssignment.findMany({
        where: { sessionId },
        select: { panelistEmail: true },
      });
      const emailResults = await sendPanelistAssignmentEmails({
        session: updated,
        assignments: assignmentsToNotify,
        allAttendeeEmails: currentAssignments
          .map((a) => a.panelistEmail || "")
          .filter(Boolean),
        baseUrl: input.baseUrl,
      });
      return { ...updated, emailResults };
    }
  }

  return { ...updated, emailResults: [] as Array<{ name: string; sent: boolean; reason?: string }> };
}

export async function deletePresentationSession(sessionId: string) {
  await prisma.$transaction([
    prisma.presentationAiSummary.deleteMany({ where: { sessionId } }),
    prisma.panelistCoachingEvaluation.deleteMany({ where: { sessionId } }),
    prisma.presentationPanelistAssignment.deleteMany({ where: { sessionId } }),
    prisma.presentationSession.delete({ where: { id: sessionId } }),
  ]);
}

export interface ParticipantPresentationResult {
  id: string;
  presentationType: string;
  presentationDate: string;
  presentationTime: string | null;
  location: string | null;
  title: string | null;
  finalResult: string | null;
  majorityConclusion: string;
  overallAverage: number;
  ratingLabel: string;
  submittedCount: number;
  assignedCount: number;
  dimensionAverages: Array<{
    id: string;
    title: string;
    average: number;
  }>;
  aiSummary: PresentationAiSummaryView | null;
}

export async function listPresentationResultsForParticipant(input: {
  nik?: string | null;
  name?: string | null;
}): Promise<ParticipantPresentationResult[]> {
  const nik = input.nik?.trim();
  const name = input.name?.trim();
  if (!nik && !name) return [];

  const orFilters: Array<Record<string, unknown>> = [];
  if (nik) {
    orFilters.push({ participantNik: nik });
  }
  if (name) {
    orFilters.push({ participantName: { equals: name, mode: "insensitive" } });
  }

  const sessions = await prisma.presentationSession.findMany({
    where: { OR: orFilters },
    orderBy: [{ presentationDate: "desc" }, { createdAt: "desc" }],
    include: {
      assignments: true,
      evaluations: true,
      aiSummary: true,
    },
  });

  return sessions.map((session) => {
    const evals = session.evaluations ?? [];
    const submittedCount = evals.length;
    const assignedCount = session.assignments.length;

    const dimensionAverages = PANELIST_DIMENSIONS.map((dim) => {
      const vals: number[] = [];
      for (const ev of evals) {
        const sc = (ev.scores || {}) as Record<string, number>;
        for (const c of dim.criteria) {
          const v = Number(sc[c.key]);
          if (Number.isFinite(v) && v >= 1 && v <= 4) vals.push(v);
        }
      }
      const avg = vals.length
        ? Number((vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(2))
        : 0;
      return { id: dim.id, title: dim.title, average: avg };
    });

    const overallAverage = submittedCount
      ? Number(
          (
            evals.reduce((s, ev) => s + ev.averageScore, 0) / submittedCount
          ).toFixed(2)
        )
      : 0;

    const conclusionCounts = new Map<string, number>();
    for (const ev of evals) {
      conclusionCounts.set(
        ev.conclusion,
        (conclusionCounts.get(ev.conclusion) ?? 0) + 1
      );
    }
    let majorityConclusion = "-";
    let topCount = 0;
    for (const [label, cnt] of conclusionCounts.entries()) {
      if (cnt > topCount) {
        topCount = cnt;
        majorityConclusion = label;
      }
    }

    return {
      id: session.id,
      presentationType: session.presentationType,
      presentationDate: session.presentationDate.toISOString().slice(0, 10),
      presentationTime: session.presentationTime,
      location: session.location,
      title: session.title,
      finalResult: session.finalResult,
      majorityConclusion,
      overallAverage,
      ratingLabel: overallAverage > 0 ? ratingValueToLabel(overallAverage) : "-",
      submittedCount,
      assignedCount,
      dimensionAverages,
      aiSummary: session.aiSummary
        ? {
            sessionId: session.aiSummary.sessionId,
            evaluationCount: session.aiSummary.evaluationCount,
            overallAverage: session.aiSummary.overallAverage,
            overallSummary: session.aiSummary.overallSummary,
            categorySummaries:
              (session.aiSummary.categorySummaries as unknown as CategoryAiSummaryItem[]) ??
              [],
            strengthsSummary: session.aiSummary.strengthsSummary,
            weaknessSummary: session.aiSummary.weaknessSummary,
            recommendation: session.aiSummary.recommendation,
            modelUsed: session.aiSummary.modelUsed,
            updatedAt: session.aiSummary.updatedAt.toISOString(),
          }
        : null,
    };
  });
}
