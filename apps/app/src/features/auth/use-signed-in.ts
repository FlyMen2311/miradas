import { useEffect, useState } from 'react';
import { authClient } from './auth-client';

/** `undefined` while it is not known yet. Without a server, the session saved on the phone still counts. */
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

  if (data) return true;
  return !isPending || nothingSaved ? false : undefined;
}
