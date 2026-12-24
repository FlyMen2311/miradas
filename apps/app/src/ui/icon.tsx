import type { LucideIcon } from 'lucide-react-native';
import { useCSSVariable } from 'uniwind';

type Colour =
  | '--color-text'
  | '--color-text-muted'
  | '--color-button-text'
  | '--color-accent'
  | '--color-on-photo'
  | '--color-logo-ink';

/** A drawing next to words that already say the same: a screen reader skips it. */
export function Icon({
  of: Drawing,
  colour = '--color-text',
  size = 22,
}: {
  of: LucideIcon;
  colour?: Colour;
  size?: number;
}) {
  const color = String(useCSSVariable(colour) ?? 'transparent');
  return (
    <Drawing
      size={size}
      color={color}
      strokeWidth={2.2}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
