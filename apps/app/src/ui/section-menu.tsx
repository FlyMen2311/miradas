import type { LucideIcon } from 'lucide-react-native';
import { type ReactNode, useEffect, useState } from 'react';
import { Text as NativeText, Pressable, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { Icon } from './icon';

export type MenuItem = {
  key: string;
  label: string;
  icon: LucideIcon;
  /** How many new things there are, and how a screen reader says it with the label. */
  count: number;
  spoken: string;
};

/** Where the bubble was in the last screen: each one has its own menu, and it slides from there. */
let last: number | undefined;

/** The sections of the app. A bubble marks the current one and slides on changing (docs/diseno.md). */
export function SectionMenu({
  items,
  current,
  onSelect,
}: {
  items: MenuItem[];
  current: number;
  onSelect: (key: string) => void;
}) {
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const place = useSharedValue(reduceMotion ? current : (last ?? current));
  const each = width / items.length;

  useEffect(() => {
    last = current;
    place.value = reduceMotion ? current : withSpring(current, { damping: 16, stiffness: 180 });
  }, [current, place, reduceMotion]);

  const bubble = useAnimatedStyle(
    () => ({ width: each, transform: [{ translateX: place.value * each }] }),
    [each],
  );
  return (
    <View className="px-6 pb-3 pt-1">
      <View className="rounded-panel border border-glass-border bg-glass-solid p-1.5 shadow-lg shadow-shadow">
        <View
          accessibilityRole="tablist"
          className="flex-row"
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        >
          <Animated.View
            className="absolute bottom-0 top-0 rounded-button bg-marked"
            style={bubble}
          />
          {items.map(({ key, label, icon, count, spoken }, index) => (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected: index === current }}
              accessibilityLabel={count > 0 ? spoken : label}
              className="min-h-button flex-1 items-center justify-center gap-0.5 px-1 py-1 active:opacity-80"
              onPress={() => {
                if (index !== current) onSelect(key);
              }}
            >
              <Icon of={icon} colour={index === current ? '--color-text' : '--color-text-muted'} />
              <NativeText
                // Three side by side: beyond this they would not fit, and a screen reader says them.
                maxFontSizeMultiplier={1.5}
                className={`font-medium text-caption ${index === current ? 'text-text' : 'text-text-muted'}`}
              >
                {label}
              </NativeText>
              {count > 0 && (
                <Pop key={count}>
                  <NativeText
                    // Larger, it would leave its circle and cover the icon.
                    maxFontSizeMultiplier={1.2}
                    className="font-medium text-caption text-alert-text"
                  >
                    {count > 99 ? '99+' : count}
                  </NativeText>
                </Pop>
              )}
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

/** The count, which jumps in each time it changes. */
function Pop({ children }: { children: ReactNode }) {
  const still = useReducedMotion();
  const size = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) size.value = withSpring(1, { damping: 9, stiffness: 260 });
  }, [still, size]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  return (
    <Animated.View
      className="absolute right-3 top-1 min-w-6 items-center rounded-button bg-alert px-1"
      style={style}
    >
      {children}
    </Animated.View>
  );
}
