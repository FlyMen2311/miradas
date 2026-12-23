/**
 * Names that are not taken and messages that arrive covered (FR-014, research D6). A list and not a model: whoever is
 * refused can be told why. It is not meant to catch everything: for the rest there is «Denunciar».
 */
const INSULTS = [
  'puta',
  'putas',
  'putita',
  'putilla',
  'puton',
  'hijoputa',
  'hijaputa',
  'zorra',
  'zorras',
  'maricon',
  'maricones',
  'maricona',
  'bollera',
  'travelo',
  'sudaca',
  'sudacas',
  'subnormal',
  'mongolo',
  'malparido',
  'malparida',
  'nazi',
  'hitler',
  'bitch',
  'whore',
  'slut',
  'faggot',
  'nigger',
  'cunt',
];

const SEXUAL = [
  'follar',
  'follarte',
  'follarme',
  'follamos',
  'follame',
  'polla',
  'pollon',
  'coño',
  'mamada',
  'mamadas',
  'chupamela',
  'chuparmela',
  'chupartela',
  'cipote',
  'tetas',
  'tetazas',
  'culazo',
  'masturbar',
  'masturbarme',
  'masturbarte',
  'porno',
  'nudes',
  'blowjob',
  'dickpic',
  'pussy',
];

const PHRASES = [
  'te voy a matar',
  'voy a matarte',
  'te voy a violar',
  'voy a violarte',
  'te voy a rajar',
  'te voy a pegar',
  'te voy a encontrar',
  'se donde vives',
  'vas a morir',
  'ojala te mueras',
  'muerete',
  'matate',
  'suicidate',
  'me corro en',
  'correrme en',
  'comerte el coño',
  'meterte la',
  'fuck you',
  'kill yourself',
];

/** Said of something good or of nobody: they are taken out before looking. */
const HARMLESS = ['de puta madre'];
/** Real names and surnames, or words said every day, that are also in the list of messages. */
const FINE_IN_A_MESSAGE = ['coño'];

const LOOKALIKES: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '@': 'a',
  $: 's',
  '!': 'i',
};

const plainLetters = (text: string) =>
  text
    .toLowerCase()
    .replaceAll('ñ', 'n~')
    .normalize('NFKD')
    .replace(/[\p{M}\p{Cf}]/gu, '')
    .replaceAll('n~', 'ñ');

/** As it sounds: without accents, with letters for the figures that stand for them and «p u t a» together. */
function spoken(text: string): string {
  const letters = plainLetters(text)
    // At the end of a word it is only a sign.
    .replace(/!+(?![\p{L}\d])/gu, ' ')
    .replace(
      /[\p{L}\d@$!]+/gu,
      // Only among letters: a price or a time is not a word.
      (word) =>
        /\p{L}/u.test(word) ? word.replace(/[013457@$!]/g, (one) => LOOKALIKES[one] ?? one) : word,
    );
  return letters.replace(/(?<!\p{L})\p{L}(?:[^\p{L}\d]{1,2}\p{L}(?!\p{L})){2,}/gu, (spelt) =>
    spelt.replace(/[^\p{L}]/gu, ''),
  );
}

/** Whole words, however long someone makes their letters: «putaaa». */
const anyOf = (words: string[]) => {
  const loose = words.map((word) =>
    plainLetters(word)
      .replace(/(.)\1/gu, '$1')
      .split('')
      .map((letter) => (letter === ' ' ? '[^\\p{L}]+' : `${letter}+`))
      .join(''),
  );
  return new RegExp(`(?<!\\p{L})(?:${loose.join('|')})(?!\\p{L})`, 'u');
};

const BAD_NAME = anyOf([...INSULTS, ...SEXUAL]);
const BAD_MESSAGE = anyOf([
  ...INSULTS,
  ...SEXUAL.filter((word) => !FINE_IN_A_MESSAGE.includes(word)),
  ...PHRASES,
]);
const NOTHING = new RegExp(anyOf(HARMLESS).source, 'gu');

const ADDRESS =
  /https?:|www\.|@\p{L}|(?<![\p{L}\d])[\p{L}\d-]+\s?\.\s?(?:com|es|net|org|app|me|io|info|eu|cat|link|tv|xyz|ly)(?!\p{L})/iu;
const PHONE_FIGURES = 6;

/** Insults, sexual content, a phone or a web address (story 3). */
export function isNameAllowed(name: string): boolean {
  const figures = name.normalize('NFKC').replace(/\D/g, '').length;
  return figures < PHONE_FIGURES && !ADDRESS.test(name) && !BAD_NAME.test(spoken(name));
}

/** Threats, grave insults or explicit sexual content: who receives it decides whether to see it. */
export const shouldBeCovered = (text: string): boolean =>
  BAD_MESSAGE.test(spoken(text).replace(NOTHING, ' '));
