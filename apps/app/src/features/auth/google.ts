import type { GoogleOneTapSignIn } from 'react-native-nitro-google-signin';

// The only file that knows the Google library (research D2). The ids are public: every copy of the app carries them.
const WEB_CLIENT_ID = '262326777418-thbitnr5sn1im4uq9ph50al8bl9jh2du.apps.googleusercontent.com';
const IOS_CLIENT_ID = '262326777418-0ahkh7ccuj7h9vcg0612meb42fhcrv9r.apps.googleusercontent.com';

export type GoogleAnswer = { idToken: string; email: string | null } | 'cancelled' | 'failed';

function load(): typeof GoogleOneTapSignIn | null {
  try {
    return require('react-native-nitro-google-signin').GoogleOneTapSignIn;
  } catch {
    // Expo Go has no Google module: there, only the code by mail.
    return null;
  }
}

const google = load();

export const hasGoogle = google !== null;

/** Google's own dialog. Its session is not kept in the phone: Miradas has its own. */
export async function askGoogle(): Promise<GoogleAnswer> {
  if (!google) return 'failed';
  try {
    google.configure({ webClientId: WEB_CLIENT_ID, iosClientId: IOS_CLIENT_ID });
    await google.checkPlayServices();
    const { type, data } = await google.presentExplicitSignIn();
    if (type === 'cancelled') return 'cancelled';
    if (!data) return 'failed';
    await google.signOut().catch(() => undefined);
    return { idToken: data.idToken, email: data.user.email };
  } catch (error) {
    return (error as { code?: string }).code === 'SIGN_IN_CANCELLED' ? 'cancelled' : 'failed';
  }
}
