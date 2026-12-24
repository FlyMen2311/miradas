import '../global.css';
import '@/i18n';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useSignedIn } from '@/features/auth/use-signed-in';
import { useLiveOf } from '@/features/live/use-live';
import { useLooksOf } from '@/features/looks/looks';
import { useNoticesOf } from '@/features/notices/use-notices';
import { useStandingOf } from '@/features/standing/standing';
import { StandingGate } from '@/features/standing/standing-gate';
import { useVisibilityOf } from '@/features/visibility/use-visibility';
import { VisibilityBar } from '@/features/visibility/visibility-bar';
import { Opening } from '@/ui/opening';

SplashScreen.preventAutoHideAsync();

/** Root: Brisa's fonts, the texts and the status bar; the theme follows the phone (Uniwind's system theme). */
export default function RootLayout() {
  const [loaded, error] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_800ExtraBold,
  });

  const signedIn = useSignedIn();
  useVisibilityOf(signedIn);
  useStandingOf(signedIn);
  useLiveOf(signedIn);
  useLooksOf(signedIn);
  const ready = Boolean(loaded || error) && signedIn !== undefined;
  useNoticesOf(signedIn, ready);

  useEffect(() => {
    // Without the fonts the app still opens, in the system font: better than staying on the splash screen.
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <>
      <StatusBar style="auto" />
      {/* Its own margins: while the bar is under the screens, it is the bar that keeps clear of the phone's edge. */}
      <StandingGate>
        <SafeAreaProvider>
          <Stack screenOptions={{ headerShown: false }}>
            {/* Where to land is said here: left to itself, the router goes to the open screen with the shortest name. */}
            <Stack.Protected guard={!signedIn} redirectTo="registro/index">
              <Stack.Screen name="index" />
              <Stack.Screen name="entrar/index" />
            </Stack.Protected>
            <Stack.Protected guard={signedIn === true} redirectTo="index">
              <Stack.Screen name="registro/index" />
              {/* The menu's sections change without sliding: only its bubble moves. */}
              <Stack.Screen name="cerca/index" options={{ animation: 'none' }} />
              <Stack.Screen name="cerca/desaparecer" />
              <Stack.Screen name="miradas/index" options={{ animation: 'none' }} />
              <Stack.Screen name="miradas/[id]" />
              <Stack.Screen name="miradas/nueva" options={{ animation: 'fade' }} />
              <Stack.Screen name="perfil/index" options={{ animation: 'none' }} />
              <Stack.Screen name="perfil/borrar" />
              <Stack.Screen name="visible/index" />
            </Stack.Protected>
            {/* Open to everyone: it is shown as the session of a refused account is being forgotten. */}
            <Stack.Screen name="registro/no-puedes" />
          </Stack>
        </SafeAreaProvider>
        {signedIn && <VisibilityBar />}
      </StandingGate>
      <Opening />
    </>
  );
}
