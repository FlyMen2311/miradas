import { useEffect } from 'react';
import { AppState } from 'react-native';
import { authClient } from '@/features/auth/auth-client';
import { useSignedOut } from '@/features/auth/use-signed-out';
import { Live, type Socket } from './live';

const URL = `${process.env.EXPO_PUBLIC_API_URL ?? ''}/v1/live`.replace(/^http/, 'ws');

/** React Native's own takes headers, which the type of the browsers' one does not know. */
const PhoneSocket = WebSocket as unknown as new (
  url: string,
  protocols: undefined,
  options: { headers: Record<string, string> },
) => Socket;

export const live = new Live(
  async () =>
    new PhoneSocket(URL, undefined, { headers: { cookie: await authClient.getCookie() } }),
);

/** Connected while someone is signed in and the app is in front. */
export function useLiveOf(signedIn: boolean | undefined) {
  useEffect(() => {
    if (!signedIn || !process.env.EXPO_PUBLIC_API_URL) return;
    const follow = () => (AppState.currentState === 'active' ? live.start() : live.stop());
    follow();
    const subscription = AppState.addEventListener('change', follow);
    return () => subscription.remove();
  }, [signedIn]);
  useSignedOut(signedIn, () => live.stop());
}
