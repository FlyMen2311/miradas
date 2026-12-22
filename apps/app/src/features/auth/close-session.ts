import { answered } from '../api/answered';

/**
 * Closes the session on the server and only then on the phone, and says whether it could. The accounts client does it
 * the other way round: without a connection the session would look closed while it stayed valid (FR-008).
 */
export async function closeSession(
  tellServer: (signal: AbortSignal) => Promise<Response>,
  forget: () => Promise<unknown>,
): Promise<boolean> {
  const response = await answered(tellServer);
  if (!response?.ok) return false;
  await forget();
  return true;
}
