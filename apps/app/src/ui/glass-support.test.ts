import { describe, expect, it } from 'vitest';
import { glassStyle } from './glass-support';

describe('glassStyle', () => {
  it('blurs on iOS', () => {
    expect(glassStyle({ OS: 'ios', Version: '16.0' })).toBe('blur');
  });

  it('blurs on Android 12 (API 31) and later', () => {
    expect(glassStyle({ OS: 'android', Version: 31 })).toBe('blur');
    expect(glassStyle({ OS: 'android', Version: 35 })).toBe('blur');
  });

  it('uses the solid colour on Android 11 (API 30) and earlier', () => {
    expect(glassStyle({ OS: 'android', Version: 30 })).toBe('solid');
    expect(glassStyle({ OS: 'android', Version: 26 })).toBe('solid');
  });

  it('uses the solid colour on any other system', () => {
    expect(glassStyle({ OS: 'web', Version: '' })).toBe('solid');
  });
});
