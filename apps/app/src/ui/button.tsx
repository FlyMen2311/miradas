import type { LucideIcon } from 'lucide-react-native';
import { type PressableProps, Text } from 'react-native';
import { Icon } from './icon';
import { Springy } from './springy';

/** One `primary` a screen at most; `quiet`, only words, for what is seldom needed; `small`, beside a text. */
type Kind = 'primary' | 'secondary' | 'quiet' | 'small';

const KINDS = {
  primary: {
    box: 'min-h-button px-6 py-3 bg-button shadow-lg shadow-shadow',
    label: 'text-button-text',
    icon: '--color-button-text',
  },
  secondary: {
    box: 'min-h-button px-6 py-3 border border-glass-border bg-glass',
    label: 'text-text',
    icon: '--color-text',
  },
  quiet: { box: 'min-h-touch px-4 py-2', label: 'text-text-muted', icon: '--color-text-muted' },
  small: { box: 'min-h-touch px-4 py-2 bg-marked', label: 'text-text', icon: '--color-text' },
} as const;

/**
 * Brisa button: 56 points high (44 is the minimum touch target), radius 22, announced as a button with its label.
 */
export function Button({
  label,
  kind = 'primary',
  icon,
  ...props
}: Omit<PressableProps, 'children' | 'onPressIn' | 'onPressOut'> & {
  label: string;
  kind?: Kind;
  icon?: LucideIcon;
}) {
  const { box, label: labelColor, icon: iconColour } = KINDS[kind];
  return (
    <Springy
      accessibilityLabel={label}
      className={`min-w-touch flex-row items-center justify-center gap-2 rounded-button ${box}`}
      {...props}
    >
      {icon && <Icon of={icon} colour={iconColour} />}
      <Text className={`shrink font-medium text-body text-center ${labelColor}`}>{label}</Text>
    </Springy>
  );
}
