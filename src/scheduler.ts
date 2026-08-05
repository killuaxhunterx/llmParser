export interface IntervalSchedulerHandle {
  stop: () => void;
}

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Thin setInterval wrapper: runs runPipeline immediately, then again every
 * intervalMs — used for both the daily current-cycle pipeline and backfill's
 * own, less-frequent historical discovery (see main.ts). A rejected run is
 * logged (console.error) rather than left uncaught or allowed to stop future
 * ticks — a bad run today shouldn't prevent tomorrow's from firing.
 */
export function startIntervalScheduler(runPipeline: () => Promise<unknown>, intervalMs: number = ONE_DAY_MS): IntervalSchedulerHandle {
  const tick = (): void => {
    runPipeline().catch((error: unknown) => {
      console.error('startIntervalScheduler: scheduled run failed', error);
    });
  };

  tick();
  const timer = setInterval(tick, intervalMs);
  return { stop: () => clearInterval(timer) };
}
