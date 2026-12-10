export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { ensureWeSignDailyScheduler } = await import("@/lib/wesign-sync");
    ensureWeSignDailyScheduler();
  }
}
