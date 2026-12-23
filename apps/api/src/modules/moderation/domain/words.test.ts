import { describe, expect, it } from 'vitest';
import { isNameAllowed, shouldBeCovered } from './words';

describe('a name', () => {
  it.each([
    'Julia',
    'José Ángel',
    'Begoña',
    'Concha',
    'Íñigo',
    'Analía',
    'Dolores',
    'M.ª José',
    'J. J.',
    'Ana B',
    'Eva 23',
    'Ігор',
    'Сергій',
    '美咲',
    'Zoë',
    'Computadora',
    'Disputa',
    'Es Me',
  ])('can be %s', (name) => expect(isNameAllowed(name)).toBe(true));

  it.each([
    'Puta',
    'PUTA',
    'Pútaaa',
    'La Put4',
    'p u t a',
    'P.u.t.a',
    'p\u200buta',
    'Maricón',
    'M@ricon',
    'Pollon69',
    'Coño',
    'Eva 612345678',
    '6 1 2 3 4 5 6 7 8',
    '６１２３４５６７８',
    '@evita',
    'eva.com',
    'eva . es',
    'www.eva',
    'https://x',
  ])('cannot be %s', (name) => expect(isNameAllowed(name)).toBe(false));
});

describe('a message', () => {
  it.each([
    'Hola, ¿qué tal?',
    'Lo pasé de puta madre',
    '¡Coño, qué susto!',
    'Quedamos a las 7:30 en el 14',
    'Me encanta la computadora y la disputa',
    'Te voy a encantar',
    'Escríbeme al 612 345 678',
    'Trabajo en matemáticas',
    'A mí me va bien, y a ti?',
    '',
  ])('arrives as it is: %s', (text) => expect(shouldBeCovered(text)).toBe(false));

  it.each([
    'eres una puta',
    'PUTAAAA',
    'eres una p.u.t.a',
    'hijo de puta',
    'Te voy a matar',
    'te   voy\na matar!!',
    'sé dónde vives',
    'suicídate',
    'quiero f0llarte',
    'mándame nudes',
    'de puta madre, puta',
  ])('arrives covered: %s', (text) => expect(shouldBeCovered(text)).toBe(true));

  it('of the longest kind takes no time', () => {
    const start = performance.now();
    for (const text of ['a '.repeat(500), 'p.'.repeat(500), 'puta'.repeat(250), 'e'.repeat(1000)]) {
      shouldBeCovered(text);
    }
    expect(performance.now() - start).toBeLessThan(100);
  });
});
