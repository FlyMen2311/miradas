import { getHealth } from '@miradas/api-client';
import { useCallback, useEffect, useReducer } from 'react';
import { answerStatus, type HealthRequest, nextStatus, probeServer } from './server-status';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

const requestHealth: HealthRequest = async (signal) => {
  if (!API_URL) {
    // A build without the server's address: say why instead of only showing the notice.
    console.error('EXPO_PUBLIC_API_URL is not set: see docs/instalacion.md');
    throw new Error('EXPO_PUBLIC_API_URL is not set');
  }
  const { data, response } = await getHealth({ baseUrl: API_URL, signal });
  if (!response) throw new Error('No answer from the server');
  // On a 200, `data` is the parsed body; if reading it failed it is undefined and the answer is refused.
  return answerStatus(response.status, data);
};

/** Asks the server once when the screen opens, and again only when the person taps «Reintentar». */
export function useServerStatus() {
  const [status, dispatch] = useReducer(nextStatus, 'checking');

  useEffect(() => {
    if (status !== 'checking') return;
    let current = true;
    probeServer(requestHealth).then((event) => {
      if (current) dispatch(event);
    });
    return () => {
      current = false;
    };
  }, [status]);

  const retry = useCallback(() => dispatch({ type: 'retry' }), []);
  return { status, retry };
}
