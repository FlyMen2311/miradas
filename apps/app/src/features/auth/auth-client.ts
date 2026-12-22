import { expoClient } from '@better-auth/expo/client';
import { client } from '@miradas/api-client';
import { emailOTPClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';
import * as SecureStore from 'expo-secure-store';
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
