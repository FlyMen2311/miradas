import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import es from './es.json';

export const resources = { es: { translation: es } } as const;
export const fallbackLanguage = 'es';

type Language = keyof typeof resources;

/** The phone's first language we have texts for; Spanish until there are more translations. */
export function pickLanguage(phoneLanguages: ReadonlyArray<string | null>): Language {
  const supported = phoneLanguages.find(
    (language): language is Language => language !== null && language in resources,
  );
  return supported ?? fallbackLanguage;
}

i18n.use(initReactI18next).init({
  resources,
  lng: pickLanguage(getLocales().map(({ languageCode }) => languageCode)),
  fallbackLng: fallbackLanguage,
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
