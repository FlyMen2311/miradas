import type { LucideIcon } from 'lucide-react-native';
import { Text as NativeText, type PressableProps, View } from 'react-native';
import { Icon } from './icon';
import { Springy } from './springy';

/** A round button with a drawing, and its name under it unless `bare`: then only a screen reader says it. */
export function RoundButton({
  icon,
  label,
  bare = false,
  outer,
  ...props
}: Omit<PressableProps, 'children' | 'onPressIn' | 'onPressOut'> & {
  icon: LucideIcon;
  label: string;
  bare?: boolean;
  outer?: string;
}) {
  return (
    <Springy
      {...(outer ? { outer } : {})}
      accessibilityLabel={label}
      className="min-h-touch min-w-touch items-center gap-1"
      {...props}
    >
      <View className="h-12 w-12 items-center justify-center rounded-full border border-glass-border bg-glass">
        <Icon of={icon} />
      </View>
      {!bare && (
        <NativeText
          // Three side by side: beyond this they would not fit, and a screen reader says them.
          maxFontSizeMultiplier={1.5}
          className="text-center font-medium text-caption text-text"
        >
          {label}
        </NativeText>
      )}
    </Springy>
  );
}
