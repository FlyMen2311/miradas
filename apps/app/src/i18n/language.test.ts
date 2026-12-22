import { describe, expect, it } from 'vitest';
import { pickLanguage } from './language';

describe('pickLanguage', () => {
  it('uses Spanish on a phone in Spanish', () => {
    expect(pickLanguage(['es'])).toBe('es');
  });

  it('uses the first language with texts, in the order the phone prefers', () => {
    expect(pickLanguage(['de', 'es', 'en'])).toBe('es');
  });

  it('falls back to Spanish when the phone has no language with texts, or none at all', () => {
    expect(pickLanguage(['en', 'fr'])).toBe('es');
    expect(pickLanguage([null])).toBe('es');
    expect(pickLanguage([])).toBe('es');
  });
});
