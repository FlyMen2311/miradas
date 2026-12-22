import { Text as NativeText, type TextProps } from 'react-native';

type Variant = 'title' | 'body' | 'strong' | 'muted' | 'caption';

const VARIANTS: Record<Variant, string> = {
  title: 'font-display text-title tracking-title text-text',
  body: 'font-sans text-body text-text',
  // A variant and not a class on top of another: of two fonts, the one that stays depends on the stylesheet's order.
  strong: 'font-medium text-body text-text',
  muted: 'font-sans text-body text-text-muted',
  caption: 'font-sans text-caption text-text-muted',
};

/** Brisa text. Scales with the phone's font size; nothing is smaller than 13 points. */
export function Text({
  variant = 'body',
  className,
  ...props
}: TextProps & { variant?: Variant; className?: string }) {
  return (
    <NativeText
      accessibilityRole={variant === 'title' ? 'header' : 'text'}
      className={`${VARIANTS[variant]} ${className ?? ''}`}
      {...props}
    />
  );
}
