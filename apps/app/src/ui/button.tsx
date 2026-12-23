import type { LucideIcon } from 'lucide-react-native';
import { type PressableProps, Text } from 'react-native';
import { Icon } from './icon';
import { Springy } from './springy';

type Kind = 'primary' | 'secondary';

const KINDS = {
  primary: { box: 'bg-button', label: 'text-button-text', icon: '--color-button-text' },
  secondary: {
    box: 'border border-glass-border bg-glass',
    label: 'text-text',
    icon: '--color-text',
  },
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
      className={`min-h-button min-w-touch flex-row items-center justify-center gap-2 rounded-button px-6 ${box}`}
      {...props}
    >
      {icon && <Icon of={icon} colour={iconColour} />}
      <Text className={`shrink font-medium text-body text-center ${labelColor}`}>{label}</Text>
    </Springy>
  );
}
