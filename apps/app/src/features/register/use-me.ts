import { getMe, type Me } from '@miradas/api-client';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { answered } from '@/features/api/answered';
import { authClient } from '@/features/auth/auth-client';

export type MeState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; me: Me };

/** The person's own account, as the server has it. A session the server no longer accepts is closed here too. */
export function useMe() {
  const [state, setState] = useState<MeState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  // Asked each time the screen comes to the front, as another screen may have changed it. What is already shown stays
  // while it is read again.
  useFocusEffect(
    // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` only asks again.
    useCallback(() => {
      let current = true;
      setState((shown) => (shown.status === 'ready' ? shown : { status: 'loading' }));
      answered((signal) => getMe({ signal })).then((result) => {
        if (!current) return;
        if (result?.data) setState({ status: 'ready', me: result.data });
        else if (result?.response?.status === 401) authClient.signOut();
        else setState((shown) => (shown.status === 'ready' ? shown : { status: 'error' }));
      });
      return () => {
        current = false;
      };
    }, [attempt]),
  );

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  /** After a change the server answers with the account as it is now. */
  const replace = useCallback((me: Me) => setState({ status: 'ready', me }), []);
  return { state, reload, replace };
}
