import { getMe, type Me } from '@miradas/api-client';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { answered } from '@/features/api/answered';
import { authClient } from '@/features/auth/auth-client';
import { useStanding } from '@/features/standing/standing';

export type MeState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; me: Me };

/** While a new photo is being checked. */
const CHECKING_MS = 3_000;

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

  // Its result comes on its own, in seconds.
  const checking = state.status === 'ready' && state.me.newPhoto?.state === 'checking';
  useEffect(() => {
    if (!checking) return;
    const timer = setInterval(read, CHECKING_MS);
    return () => clearInterval(timer);
  }, [checking, read]);

  // And again each time the screen comes to the front, as another screen may have changed the account.
  useFocusEffect(read);

  const reload = useCallback(() => {
    setState({ status: 'loading' });
    read();
  }, [read]);

  // While suspended the account cannot be read. Under that notice, this is ready for when it ends.
  const suspended = useStanding()?.state === 'suspended';
  const wasSuspended = useRef(suspended);
  useEffect(() => {
    if (wasSuspended.current && !suspended) {
      setState((shown) => (shown.status === 'ready' ? shown : { status: 'loading' }));
      read();
    }
    wasSuspended.current = suspended;
  }, [suspended, read]);
  /** After a change the server answers with the account as it is now. */
  const replace = useCallback((me: Me) => {
    latest.current += 1;
    setState({ status: 'ready', me });
  }, []);
  return { state, reload, replace };
}
