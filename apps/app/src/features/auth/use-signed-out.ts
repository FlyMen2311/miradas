import { useEffect, useRef } from 'react';

/**
 * Forgets what belonged to whoever has signed out. Never on unmounting: Android takes the screens down when the app is
 * closed, while the process goes on for someone visible, and may draw them again before the old ones have gone.
 */
export function useSignedOut(signedIn: boolean | undefined, forget: () => void) {
  const run = useRef(forget);
  run.current = forget;
  useEffect(() => {
    if (signedIn === false) run.current();
  }, [signedIn]);
}
