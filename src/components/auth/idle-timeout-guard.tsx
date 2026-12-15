"use client";

import { useEffect } from "react";
import { signOut, useSession } from "next-auth/react";

const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 menit standar enterprise HR
const CHECK_INTERVAL_MS = 30 * 1000;
const THROTTLE_MS = 15 * 1000;
const STORAGE_KEY = "harmoni_last_activity";

/**
 * Enforces a 30-minute idle / inactivity timeout across tabs and browser
 * re-opens. If the user is inactive for >30 minutes, signs them out to `/login`.
 */
export function IdleTimeoutGuard() {
  const { status } = useSession();

  useEffect(() => {
    if (status !== "authenticated") {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
      return;
    }

    let lastRecorded = 0;

    const readLastActivity = (): number => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? Number(raw) : NaN;
        return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
      } catch {
        return 0;
      }
    };

    const writeLastActivity = (now: number) => {
      lastRecorded = now;
      try {
        localStorage.setItem(STORAGE_KEY, String(now));
      } catch {
        // ignore storage errors
      }
    };

    const expireSessionIfIdle = () => {
      const last = readLastActivity();
      if (last > 0 && Date.now() - last > IDLE_TIMEOUT_MS) {
        try {
          localStorage.removeItem(STORAGE_KEY);
        } catch {
          // ignore
        }
        void signOut({ callbackUrl: "/login?error=SessionExpired" });
        return true;
      }
      return false;
    };

    // On mount: if already past idle timeout (e.g. closed & reopened after >30m), sign out immediately
    if (expireSessionIfIdle()) return;
    if (readLastActivity() === 0) {
      writeLastActivity(Date.now());
    }

    const recordActivity = () => {
      const now = Date.now();
      if (now - lastRecorded < THROTTLE_MS) return;
      if (expireSessionIfIdle()) return;
      writeLastActivity(now);
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        expireSessionIfIdle();
      }
    };

    const events: Array<keyof WindowEventMap> = [
      "mousemove",
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
    ];
    for (const ev of events) {
      window.addEventListener(ev, recordActivity, { passive: true });
    }
    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    const interval = window.setInterval(expireSessionIfIdle, CHECK_INTERVAL_MS);

    return () => {
      for (const ev of events) {
        window.removeEventListener(ev, recordActivity);
      }
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.clearInterval(interval);
    };
  }, [status]);

  return null;
}
