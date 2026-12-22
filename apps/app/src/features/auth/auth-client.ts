import { expoClient } from '@better-auth/expo/client';
import { client } from '@miradas/api-client';
import { emailOTPClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';
import * as SecureStore from 'expo-secure-store';
import { closeSession } from './close-session';
import { withSession } from './session-cookie';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

/** The accounts client. The session is kept in the phone's secure store. */
export const authClient = createAuthClient({
  // A build without the server's address still opens: every request fails and the screens say so.
  baseURL: API_URL || 'http://api.invalid',
  basePath: '/v1/auth',
  fetchOptions: { timeout: 10_000 },
  plugins: [
    expoClient({ scheme: 'miradas', storagePrefix: 'miradas', storage: SecureStore }),
    emailOTPClient(),
  ],
});

// Every other request to the API carries the same session.
client.setConfig({ baseUrl: API_URL, credentials: 'omit' });
client.interceptors.request.use(withSession(() => authClient.getCookie()));

/** Closes this phone's session, on the server first. False if it could not be reached: the session goes on. */
export const signOutHere = (hide: () => Promise<boolean>) =>
  closeSession(
    hide,
    async (signal) =>
      fetch(`${API_URL}/v1/auth/sign-out`, {
        method: 'POST',
        // What the accounts client sends: there is no browser to add the origin.
        headers: {
          'content-type': 'application/json',
          'expo-origin': 'miradas://',
          cookie: await authClient.getCookie(),
        },
        credentials: 'omit',
        body: '{}',
        signal,
      }),
    () => authClient.signOut(),
  );
