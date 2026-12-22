import { getMe, type Me } from '@miradas/api-client';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { answered } from '@/features/api/answered';
import { authClient } from '@/features/auth/auth-client';

export type MeState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; me: Me };

/** The person's own account, as the server has it. A session the server no longer accepts is closed here too. */
export function useMe() {
  const [state, setState] = useState<MeState>({ status: 'loading' });
  // Only the newest answer counts.
  const latest = useRef(0);

  const read = useCallback(() => {
    latest.current += 1;
    const asked = latest.current;
    answered((signal) => getMe({ signal })).then((result) => {
      if (asked !== latest.current) return;
      if (result?.data) setState({ status: 'ready', me: result.data });
      else if (result?.response?.status === 401) authClient.signOut();
      // What is already shown stays: a failed refresh does not take it down.
      else setState((shown) => (shown.status === 'ready' ? shown : { status: 'error' }));
    });
  }, []);

  // The first reading does not wait for the focus: as the signed-in screens replace the others, a screen may be
  // mounted without ever being told it has it.
  useEffect(() => {
    read();
    return () => {
      latest.current += 1;
    };
  }, [read]);

  // And again each time the screen comes to the front, as another screen may have changed the account.
  useFocusEffect(read);

  const reload = useCallback(() => {
    setState({ status: 'loading' });
    read();
  }, [read]);
  /** After a change the server answers with the account as it is now. */
  const replace = useCallback((me: Me) => {
    latest.current += 1;
    setState({ status: 'ready', me });
  }, []);
  return { state, reload, replace };
}
