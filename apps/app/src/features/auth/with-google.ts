import type { GoogleAnswer } from './google';
import { type Failure, toFailure } from './sign-in-state';

type ServerError = { status?: number; code?: string } | null;

type Ports = {
  ask: () => Promise<GoogleAnswer>;
  signIn: (idToken: string) => Promise<{ error: ServerError }>;
  /** The accounts client reads the session again by itself after a code by mail, but not after this. */
  sessionChanged: () => void;
};

/** Signs in with Google and says what the screen has to do. */
export async function withGoogle({
  ask,
  signIn,
  sessionChanged,
}: Ports): Promise<'done' | 'cancelled' | Failure> {
  const answer = await ask();
  if (answer === 'cancelled') return 'cancelled';
  if (answer === 'failed') return { kind: 'google' };
  const { error } = await signIn(answer.idToken);
  if (!error) {
    sessionChanged();
    return 'done';
  }
  // Another account has that address: it is only joined after its code (research D3).
  if (error.code === 'OAUTH_LINK_ERROR') {
    return { kind: 'notLinked', email: answer.email ?? '', idToken: answer.idToken };
  }
  const failure = toFailure(error);
  // Answered, but refused: the connection is not to blame.
  return failure.kind === 'offline' && error.status && error.status < 500
    ? { kind: 'google' }
    : failure;
}
