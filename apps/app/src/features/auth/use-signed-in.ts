import { useEffect, useRef, useState } from 'react';
import { authClient } from './auth-client';

/**
 * `undefined` only until it is first known: while the session is read again the last answer stands, so the screens are
 * not taken down. Without a server, the session saved on the phone still counts.
 */
export function useSignedIn(): boolean | undefined {
  const { data, isPending } = authClient.useSession();
  const [nothingSaved, setNothingSaved] = useState(false);

  useEffect(() => {
    // With nothing saved there is no session to wait for: the welcome can show without asking the server.
    authClient.getCookie().then(
      (cookie) => setNothingSaved(!cookie),
      () => setNothingSaved(true),
    );
  }, []);

  const last = useRef<boolean>(undefined);
  if (data) last.current = true;
  else if (!isPending || (nothingSaved && last.current === undefined)) last.current = false;
  return last.current;
}
