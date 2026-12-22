import { getMe, type Me } from '@miradas/api-client';
import { useCallback, useEffect, useState } from 'react';
import { answered } from '@/features/api/answered';
import { authClient } from '@/features/auth/auth-client';

export type MeState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; me: Me };

/** The person's own account, as the server has it. A session the server no longer accepts is closed here too. */
export function useMe() {
  const [state, setState] = useState<MeState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` only asks again.
  useEffect(() => {
    let current = true;
    setState({ status: 'loading' });
    answered((signal) => getMe({ signal })).then((result) => {
      if (!current) return;
      if (result?.data) setState({ status: 'ready', me: result.data });
      else if (result?.response?.status === 401) authClient.signOut();
      else setState({ status: 'error' });
    });
    return () => {
      current = false;
    };
  }, [attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, reload };
}
