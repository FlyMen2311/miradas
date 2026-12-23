import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(
  resolve(__dirname, '../../../../packages/design-tokens/theme.css'),
  'utf8',
);

/** The strongest the blobs are painted, at their centre (blob-background.tsx). */
const BLOB_OPACITY = 0.85;
/** What darkens a photo under the name (scrim.tsx). */
const SCRIM_OPACITY = 0.66;

type Colour = [number, number, number];

function theme(mode: 'light' | 'dark') {
  const block = css.split(`@variant ${mode} {`)[1]?.split('}')[0] ?? '';
  const value = (name: string) => block.match(new RegExp(`--color-${name}: ([^;]+);`))?.[1] ?? '';
  return {
    solid: (name: string): Colour => {
      const hex = value(name);
      return [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)) as Colour;
    },
    see: (name: string) => {
      const [r = 0, g = 0, b = 0, alpha = 0] = (value(name).match(/[\d.]+/g) ?? []).map(Number);
      return { colour: [r, g, b] as Colour, alpha };
    },
  };
}

const over = (top: Colour, alpha: number, under: Colour) =>
  top.map((channel, i) => channel * alpha + (under[i] ?? 0) * (1 - alpha)) as Colour;

function luminance(colour: Colour) {
  const [r = 0, g = 0, b = 0] = colour.map((channel) => {
    const share = channel / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Colour, b: Colour) {
  const [dark = 0, light = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

describe.each(['light', 'dark'] as const)('text in %s mode (WCAG 2.2 AA, 4.5)', (mode) => {
  const { solid, see } = theme(mode);
  const { colour, alpha } = see('glass');
  const background = solid('background');
  // Content scrolls and the blobs drift: any text can end up over the centre of any of them.
  const grounds = [
    background,
    ...['blob-1', 'blob-2', 'blob-3'].map((blob) => over(solid(blob), BLOB_OPACITY, background)),
  ].flatMap((ground) => {
    const panel = over(colour, alpha, ground);
    // Bare, on a panel, and on a button or field inside a panel.
    return [ground, panel, over(colour, alpha, panel)];
  });

  it('is readable on the bar of who is visible and on the main button', () => {
    expect(contrast(solid('text'), solid('glass-solid'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(solid('button-text'), solid('button'))).toBeGreaterThanOrEqual(4.5);
  });

  it('is readable on the number of new looks and on the section the menu marks', () => {
    expect(contrast(solid('alert-text'), solid('alert'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(solid('text-muted'), solid('glass-solid'))).toBeGreaterThanOrEqual(4.5);
    const marked = see('marked');
    const ground = over(marked.colour, marked.alpha, solid('glass-solid'));
    expect(contrast(solid('text'), ground)).toBeGreaterThanOrEqual(4.5);
  });

  it('is readable straight on any photo, also a white one', () => {
    const white: Colour = [255, 255, 255];
    const ground = over(solid('scrim'), SCRIM_OPACITY, white);
    expect(contrast(solid('on-photo'), ground)).toBeGreaterThanOrEqual(4.5);
  });

  it('is readable in the field and the messages of a chat, over its solid bar', () => {
    const field = over(colour, alpha, solid('glass-solid'));
    for (const name of ['text', 'text-muted']) {
      expect(contrast(solid(name), field)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(solid(name), solid('glass-solid'))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(['text', 'text-muted'])('%s is readable wherever it falls', (name) => {
    for (const ground of grounds) {
      expect(contrast(solid(name), ground)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
