import { Linking } from 'react-native';

/** The same pages anyone can read without an account. */
export type WebPage = 'normas' | 'proteccion-menores' | 'contacto';

/** False if the phone has nothing to open it with. */
export const openPage = (page: WebPage): Promise<boolean> =>
  Linking.openURL(`${process.env.EXPO_PUBLIC_API_URL ?? ''}/${page}`).then(
    () => true,
    () => false,
  );
