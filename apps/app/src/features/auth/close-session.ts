import { answered } from '../api/answered';

/**
 * Closes the session on the server and only then on the phone, and says whether it could. The accounts client does it
 * the other way round: without a connection the session would look closed while it stayed valid (FR-008).
 * Before that, the person is hidden: afterwards nobody could ask for it (spec 003).
 */
export async function closeSession(
  hide: () => Promise<boolean>,
  tellServer: (signal: AbortSignal) => Promise<Response>,
  forget: () => Promise<unknown>,
): Promise<boolean> {
  if (!(await hide())) return false;
  const response = await answered(tellServer);
  if (!response?.ok) return false;
  await forget();
  return true;
}
