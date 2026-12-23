import type { LucideIcon } from 'lucide-react-native';
import { Text as NativeText, type PressableProps, useWindowDimensions, View } from 'react-native';
import { Icon } from './icon';
import { Springy } from './springy';

/** The place of each one in a row of three or four that wraps: with large text, two by two, or their words would be cut. */
export function usePlace() {
  return useWindowDimensions().fontScale > 1.15 ? 'w-1/2' : 'flex-1';
}

/** A round button with a drawing, and its name under it unless `bare`: then only a screen reader says it. */
export function RoundButton({
  icon,
  label,
  bare = false,
  onPhoto = false,
  outer,
  ...props
}: Omit<PressableProps, 'children' | 'onPressIn' | 'onPressOut'> & {
  icon: LucideIcon;
  label: string;
  bare?: boolean;
  /** Less see-through, to be told apart from any photo. */
  onPhoto?: boolean;
  outer?: string;
}) {
  return (
    <Springy
      {...(outer ? { outer } : {})}
      accessibilityLabel={label}
      className="min-h-touch min-w-touch items-center gap-1"
      {...props}
    >
      <View
        className={`h-12 w-12 items-center justify-center rounded-full border border-glass-border ${onPhoto ? 'bg-glass-photo' : 'bg-glass'}`}
      >
        <Icon of={icon} />
      </View>
      {!bare && (
        <NativeText
          // Two side by side: beyond this they would not fit, and a screen reader says them.
          maxFontSizeMultiplier={1.5}
          className="text-center font-medium text-caption text-text"
        >
          {label}
        </NativeText>
      )}
    </Springy>
  );
}
