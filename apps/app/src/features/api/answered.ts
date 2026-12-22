const LIMIT_MS = 10_000;

/**
 * Runs a request and gives its answer, or nothing if it fails or takes longer than the limit. The limit wins also over
 * a request that does not obey the abort.
 */
export async function answered<T>(
  run: (signal: AbortSignal) => Promise<T>,
  limit = LIMIT_MS,
): Promise<T | undefined> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(undefined);
    }, limit);
  });
  try {
    return await Promise.race([run(controller.signal), late]);
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}
