import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export type WeSignSyncState = {
  status: "idle" | "running" | "success" | "failed";
  trigger: "manual" | "scheduled" | null;
  startedAt: string | null;
  finishedAt: string | null;
  lastMessage: string | null;
};

const STATE_FILE = path.join(process.cwd(), "data", "private", "wesign-sync-state.json");
const DAILY_SYNC_HOUR_WIB = 5; // 05:00 WIB setiap hari

const DEFAULT_STATE: WeSignSyncState = {
  status: "idle",
  trigger: null,
  startedAt: null,
  finishedAt: null,
  lastMessage: null,
};

export async function readWeSignSyncState(): Promise<WeSignSyncState> {
  try {
    const raw = await readFile(STATE_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<WeSignSyncState>;
    return {
      status:
        parsed.status === "running" ||
        parsed.status === "success" ||
        parsed.status === "failed"
          ? parsed.status
          : "idle",
      trigger:
        parsed.trigger === "manual" || parsed.trigger === "scheduled"
          ? parsed.trigger
          : null,
      startedAt: parsed.startedAt ?? null,
      finishedAt: parsed.finishedAt ?? null,
      lastMessage: parsed.lastMessage ?? null,
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

async function writeWeSignSyncState(state: WeSignSyncState): Promise<void> {
  await mkdir(path.dirname(STATE_FILE), { recursive: true });
  await writeFile(STATE_FILE, JSON.stringify(state, null, 2), "utf8");
}

export function getNextWeSignSchedule(now = new Date()): {
  nextRunAt: string;
  msUntilNext: number;
  dailyTimeWib: string;
} {
  // Hitung waktu sekarang di WIB (UTC+7)
  const wibOffsetMs = 7 * 60 * 60 * 1000;
  const nowWib = new Date(now.getTime() + wibOffsetMs);
  const targetWib = new Date(nowWib);
  targetWib.setUTCHours(DAILY_SYNC_HOUR_WIB, 0, 0, 0);
  if (targetWib.getTime() <= nowWib.getTime()) {
    targetWib.setUTCDate(targetWib.getUTCDate() + 1);
  }
  const nextRunUtc = new Date(targetWib.getTime() - wibOffsetMs);
  const msUntilNext = Math.max(60_000, nextRunUtc.getTime() - now.getTime());
  return {
    nextRunAt: nextRunUtc.toISOString(),
    msUntilNext,
    dailyTimeWib: "05:00 WIB",
  };
}

export async function startWeSignSync(
  trigger: "manual" | "scheduled"
): Promise<{ started: boolean; reason?: string }> {
  const current = await readWeSignSyncState();
  if (current.status === "running") {
    return { started: false, reason: "Sinkronisasi WeSign sedang berjalan." };
  }

  const startedAt = new Date().toISOString();
  await writeWeSignSyncState({
    status: "running",
    trigger,
    startedAt,
    finishedAt: null,
    lastMessage: "Menarik data terbaru dari portal WeSign...",
  });

  const scriptPath = path.join(process.cwd(), "scripts", "sync_wesign_ptf.py");
  const pythonBin = process.env.WESIGN_PYTHON_BIN?.trim() || "python3";
  const localPort = process.env.PORT?.trim() || "3000";
  const targetUrl =
    process.env.WESIGN_TARGET_URL?.trim() || `http://127.0.0.1:${localPort}`;

  const child = spawn(pythonBin, [scriptPath], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      HARMONI_URL: targetUrl,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  let stdoutBuf = "";
  let stderrBuf = "";
  child.stdout?.on("data", (chunk) => {
    stdoutBuf = (stdoutBuf + String(chunk)).slice(-2000);
  });
  child.stderr?.on("data", (chunk) => {
    stderrBuf = (stderrBuf + String(chunk)).slice(-2000);
  });

  child.on("error", async (err) => {
    await writeWeSignSyncState({
      status: "failed",
      trigger,
      startedAt,
      finishedAt: new Date().toISOString(),
      lastMessage: `Gagal menjalankan script WeSign: ${err.message}`,
    });
  });

  child.on("close", async (code) => {
    const finishedAt = new Date().toISOString();
    if (code === 0) {
      let summaryMsg = "Sinkronisasi WeSign berhasil.";
      const jsonMatch = stdoutBuf.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          const parsed = JSON.parse(jsonMatch[0]) as {
            inserted?: number;
            updated?: number;
            cancelled?: number;
            skippedClosed?: number;
            receivedRows?: number;
          };
          summaryMsg = `Sync berhasil: ${parsed.inserted ?? 0} baru, ${parsed.updated ?? 0} update Open, ${parsed.cancelled ?? 0} cancelled, ${parsed.skippedClosed ?? 0} closed di-skip (dari ${parsed.receivedRows ?? 0} baris).`;
        } catch {
          // fallback
        }
      }
      await writeWeSignSyncState({
        status: "success",
        trigger,
        startedAt,
        finishedAt,
        lastMessage: summaryMsg,
      });
    } else {
      const errLine =
        stderrBuf.trim().split(/\r?\n/).filter(Boolean).slice(-1)[0] ||
        stdoutBuf.trim().split(/\r?\n/).filter(Boolean).slice(-1)[0] ||
        `Exit code ${code}`;
      await writeWeSignSyncState({
        status: "failed",
        trigger,
        startedAt,
        finishedAt,
        lastMessage: errLine.slice(0, 260),
      });
    }
  });

  return { started: true };
}

declare global {
  var __wesignDailyTimer: ReturnType<typeof setTimeout> | undefined;
}

export function ensureWeSignDailyScheduler() {
  if (globalThis.__wesignDailyTimer) return;

  const scheduleNext = () => {
    const { msUntilNext } = getNextWeSignSchedule();
    globalThis.__wesignDailyTimer = setTimeout(async () => {
      try {
        await startWeSignSync("scheduled");
      } catch (err) {
        console.error("[WESIGN_DAILY_SCHEDULER]", err);
      } finally {
        globalThis.__wesignDailyTimer = undefined;
        scheduleNext();
      }
    }, msUntilNext);

    if (typeof globalThis.__wesignDailyTimer.unref === "function") {
      globalThis.__wesignDailyTimer.unref();
    }
  };

  scheduleNext();
}
