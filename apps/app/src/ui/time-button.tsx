import { type PressableProps, Text, useWindowDimensions } from 'react-native';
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
  // With large letters each one takes a whole row: a third of it would split the word.
  const large = useWindowDimensions().fontScale > 1.3;
  const colour = strong ? 'text-button-text' : 'text-text';
  return (
    <Springy
      outer={large ? 'w-full' : 'flex-1'}
      accessibilityLabel={label}
      className={`items-center justify-center rounded-panel px-2 ${large ? 'flex-row items-baseline gap-2 py-4' : 'py-6'} ${strong ? 'bg-button shadow-lg shadow-shadow' : 'border border-glass-border bg-glass-solid'}`}
      {...props}
    >
      <Text className={`font-display text-title tracking-title ${colour}`}>{amount}</Text>
      <Text className={`font-medium text-caption ${colour}`}>{unit}</Text>
    </Springy>
  );
}
