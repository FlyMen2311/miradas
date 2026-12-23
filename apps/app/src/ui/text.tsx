import { Text as NativeText, type TextProps } from 'react-native';

type Variant =
  | 'name'
  | 'note'
  | 'display'
  | 'title'
  | 'heading'
  | 'body'
  | 'strong'
  | 'small'
  | 'muted'
  | 'caption';

const VARIANTS: Record<Variant, string> = {
  display: 'font-display text-display tracking-title text-text',
  title: 'font-display text-title tracking-title text-text',
  heading: 'font-display text-heading tracking-title text-text',
  // Straight on a photo, over its scrim.
  name: 'font-display text-name tracking-title text-on-photo',
  note: 'font-medium text-body text-on-photo',
  body: 'font-sans text-body text-text',
  // A variant and not a class on top of another: of two fonts, the one that stays depends on the stylesheet's order.
  strong: 'font-medium text-body text-text',
  small: 'font-medium text-caption text-text',
  muted: 'font-sans text-body text-text-muted',
  caption: 'font-sans text-caption text-text-muted',
};

const HEADERS = new Set<Variant>(['display', 'title', 'heading', 'name']);

/** Brisa text. Scales with the phone's font size; nothing is smaller than 13 points. */
export function Text({
  variant = 'body',
  className,
  ...props
}: TextProps & { variant?: Variant; className?: string }) {
  return (
    <NativeText
      accessibilityRole={HEADERS.has(variant) ? 'header' : 'text'}
      className={`${VARIANTS[variant]} ${className ?? ''}`}
      {...props}
    />
  );
}
