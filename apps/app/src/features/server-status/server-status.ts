/**
 * Whether the app can talk to the server (story 2, research D6). Pure, so it is tested without a screen.
 *
 *   checking ──200──▶ ready
 *       └── 503, network error or 10 s ──▶ unreachable ── retry ──▶ checking
 *
 * Neither ready nor unreachable asks again by itself: the person decides to retry (principle XI).
 */
export type ServerStatus = 'checking' | 'ready' | 'unreachable';

export type ServerEvent =
  | { type: 'answered'; httpStatus: number }
  | { type: 'failed' }
  | { type: 'timedOut' }
  | { type: 'retry' };

export const SERVER_TIMEOUT_MS = 10_000;

export function nextStatus(state: ServerStatus, event: ServerEvent): ServerStatus {
  if (event.type === 'retry') return state === 'unreachable' ? 'checking' : state;
  if (state !== 'checking') return state;
  if (event.type === 'answered' && event.httpStatus === 200) return 'ready';
  return 'unreachable';
}

/**
 * The status code of a health answer, as long as it is really our server answering. A 200 whose body is not a healthy
 * Health (a Wi-Fi login page after a redirect, a body cut short by the time limit) means the server was not reached.
 */
export function answerStatus(httpStatus: number, body: unknown): number {
  const healthy =
    typeof body === 'object' && body !== null && (body as { status?: unknown }).status === 'ok';
  if (httpStatus === 200 && !healthy) throw new Error('A 200 that is not a healthy answer');
  return httpStatus;
}

/** Asks for the server's health and resolves with its status code; rejects when it cannot reach it. */
export type HealthRequest = (signal: AbortSignal) => Promise<number>;

/** One request, abandoned (and aborted) after 10 s. Never retries. */
export async function probeServer(
  request: HealthRequest,
  timeoutMs: number = SERVER_TIMEOUT_MS,
): Promise<Exclude<ServerEvent, { type: 'retry' }>> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  try {
    return { type: 'answered', httpStatus: await request(controller.signal) };
  } catch {
    return timedOut ? { type: 'timedOut' } : { type: 'failed' };
  } finally {
    clearTimeout(timer);
  }
}
