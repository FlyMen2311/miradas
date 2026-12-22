import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import es from './es.json';
import { fallbackLanguage, type Language, pickLanguage } from './language';

export const resources = { es: { translation: es } } as const satisfies Record<Language, unknown>;

i18n.use(initReactI18next).init({
  resources,
  lng: pickLanguage(getLocales().map(({ languageCode }) => languageCode)),
  fallbackLng: fallbackLanguage,
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
