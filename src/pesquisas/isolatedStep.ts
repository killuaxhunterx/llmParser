export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Runs step(), catching and logging (console.error) any rejection as
 * `${label}: ${message}` instead of letting it propagate — shared by the
 * run*Pipeline orchestration modules so one step's failure (TSE unreachable,
 * a store query failing, etc.) degrades that step rather than aborting the
 * whole run. Returns a [value, error] tuple; exactly one is set. Logs the
 * formatted message as-is (no added prefix) — the label already identifies
 * which step failed, so an operator grepping for it finds it directly.
 */
export async function isolatedStep<T>(label: string, step: () => Promise<T>): Promise<[T | undefined, string | undefined]> {
  try {
    return [await step(), undefined];
  } catch (error) {
    const message = `${label}: ${errorMessage(error)}`;
    console.error(message);
    return [undefined, message];
  }
}
