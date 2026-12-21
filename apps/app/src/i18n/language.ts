/** Languages the app has texts for; Spanish first (research D12). */
export const languages = ['es'] as const;
export type Language = (typeof languages)[number];
export const fallbackLanguage: Language = 'es';

/** The phone's first language we have texts for; Spanish until there are more translations. */
export function pickLanguage(phoneLanguages: ReadonlyArray<string | null>): Language {
  const supported = phoneLanguages.find((language): language is Language =>
    (languages as ReadonlyArray<string | null>).includes(language),
  );
  return supported ?? fallbackLanguage;
}
