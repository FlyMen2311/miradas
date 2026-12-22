import { Pressable, type PressableProps, Text } from 'react-native';

type Kind = 'primary' | 'secondary';

const KINDS: Record<Kind, { box: string; label: string }> = {
  primary: { box: 'bg-button', label: 'text-button-text' },
  secondary: { box: 'border border-glass-border bg-glass', label: 'text-text' },
};

/**
 * Brisa button: 56 points high (44 is the minimum touch target), radius 22, announced as a button with its label.
 */
export function Button({
  label,
  kind = 'primary',
  ...props
}: Omit<PressableProps, 'children'> & { label: string; kind?: Kind }) {
  const { box, label: labelColor } = KINDS[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      className={`min-h-button min-w-touch items-center justify-center rounded-button px-6 active:opacity-80 ${box}`}
      {...props}
    >
      <Text className={`font-medium text-body text-center ${labelColor}`}>{label}</Text>
    </Pressable>
  );
}
