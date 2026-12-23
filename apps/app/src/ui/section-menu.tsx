import { useEffect, useState } from 'react';
import { Text as NativeText, Pressable, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

export type MenuItem = {
  key: string;
  label: string;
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
    place.value = reduceMotion
      ? current
      : withTiming(current, { duration: 350, easing: Easing.out(Easing.cubic) });
  }, [current, place, reduceMotion]);

  const bubble = useAnimatedStyle(
    () => ({ width: each, transform: [{ translateX: place.value * each }] }),
    [each],
  );
  return (
    <View className="px-6 pb-3 pt-1">
      <View className="rounded-button border border-glass-border bg-glass-solid p-1">
        <View
          accessibilityRole="tablist"
          className="flex-row"
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        >
          <Animated.View
            className="absolute bottom-0 top-0 rounded-button bg-button"
            style={bubble}
          />
          {items.map(({ key, label, count, spoken }, index) => (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected: index === current }}
              accessibilityLabel={count > 0 ? spoken : label}
              className="min-h-touch flex-1 flex-row items-center justify-center gap-1 px-1 active:opacity-80"
              onPress={() => {
                if (index !== current) onSelect(key);
              }}
            >
              <NativeText
                // Three side by side: beyond this they would not fit, and a screen reader says them.
                maxFontSizeMultiplier={1.5}
                className={`font-medium text-caption ${index === current ? 'text-button-text' : 'text-text-muted'}`}
              >
                {label}
              </NativeText>
              {count > 0 && (
                <View className="min-w-5 items-center rounded-button bg-alert px-1">
                  <NativeText
                    maxFontSizeMultiplier={1.5}
                    className="font-medium text-caption text-alert-text"
                  >
                    {count > 99 ? '99+' : count}
                  </NativeText>
                </View>
              )}
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}
