import { type PressableProps, Text } from 'react-native';
import { Springy } from './springy';

/** A length of time to choose, its number large. Said whole, as `label`, to a screen reader. */
export function TimeButton({
  label,
  amount,
  unit,
  strong = false,
  ...props
}: Omit<PressableProps, 'children' | 'onPressIn' | 'onPressOut'> & {
  label: string;
  amount: string;
  unit: string;
  strong?: boolean;
}) {
  const colour = strong ? 'text-button-text' : 'text-text';
  return (
    <Springy
      outer="min-w-24 flex-1"
      accessibilityLabel={label}
      className={`items-center justify-center rounded-panel px-2 py-6 ${strong ? 'bg-button shadow-lg shadow-shadow' : 'border border-glass-border bg-glass-solid'}`}
      {...props}
    >
      <Text className={`font-display text-title tracking-title ${colour}`}>{amount}</Text>
      <Text className={`font-medium text-caption ${colour}`}>{unit}</Text>
    </Springy>
  );
}
