/** The first Android API level where expo-blur's blur is cheap (Android 12). */
const ANDROID_BLUR_API = 31;

type Platform = { OS: string; Version: string | number };

/**
 * Where the system blurs cheaply, glass; elsewhere, Brisa's solid colour (FR-010, research D3).
 * Takes the platform as a value so it can be tested without React Native.
 */
export function glassStyle({ OS, Version }: Platform): 'blur' | 'solid' {
  if (OS === 'ios') return 'blur';
  if (OS === 'android') return Number(Version) >= ANDROID_BLUR_API ? 'blur' : 'solid';
  return 'solid';
}
