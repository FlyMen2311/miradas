import type { LucideIcon } from 'lucide-react-native';
import { type PressableProps, Text, View } from 'react-native';
import { Icon } from './icon';
import { Springy } from './springy';

/** One of a few ways to do something, with what each means inside it. `strong`: the usual one, only one a screen. */
export function OptionButton({
  icon,
  label,
  explain,
  strong = false,
  ...props
}: Omit<PressableProps, 'children' | 'onPressIn' | 'onPressOut'> & {
  icon: LucideIcon;
  label: string;
  explain: string;
  strong?: boolean;
}) {
  const colour = strong ? 'text-button-text' : 'text-text';
  return (
    <Springy
      accessibilityLabel={label}
      accessibilityHint={explain}
      className={`flex-row items-center gap-4 rounded-panel p-5 ${strong ? 'bg-button shadow-lg shadow-shadow' : 'border border-glass-border bg-glass-solid'}`}
      {...props}
    >
      <View
        className={`h-12 w-12 items-center justify-center rounded-full ${strong ? 'bg-logo' : 'bg-marked'}`}
      >
        <Icon of={icon} colour={strong ? '--color-logo-ink' : '--color-text'} />
      </View>
      <View className="flex-1 gap-1">
        <Text className={`font-medium text-body ${colour}`}>{label}</Text>
        <Text className={`font-sans text-caption ${colour}`}>{explain}</Text>
      </View>
    </Springy>
  );
}
