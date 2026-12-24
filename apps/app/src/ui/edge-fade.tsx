import { StyleSheet, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';

/** How far from the edge the content starts to fade. */
export const FADE = 28;

/**
 * Where content goes on past an edge of the screen: it fades out instead of being cut (docs/diseno.md). It reaches
 * the end of the screen, under the clock or the menu, and is not there when nothing is hidden (`shown` at 0).
 */
export function EdgeFade({ side, shown }: { side: 'top' | 'bottom'; shown: SharedValue<number> }) {
  const insets = useSafeAreaInsets();
  const colour = String(useCSSVariable('--color-background') ?? 'transparent');
  const style = useAnimatedStyle(() => ({ opacity: shown.value }));
  const top = side === 'top';
  const place = top
    ? // The margin of the safe area does not move what is placed by hand: 0 is the edge of the screen.
      { top: 0, height: insets.top + FADE }
    : { top: -FADE, bottom: -insets.bottom };
  return (
    <Animated.View pointerEvents="none" className="absolute left-0 right-0" style={[place, style]}>
      {top && <View className="flex-1 bg-background" />}
      <View style={{ height: FADE }}>
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
          <Defs>
            <LinearGradient id="edge" x1="0" y1={top ? '1' : '0'} x2="0" y2={top ? '0' : '1'}>
              <Stop offset="0" stopColor={colour} stopOpacity={0} />
              <Stop offset="1" stopColor={colour} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#edge)" />
        </Svg>
      </View>
      {!top && <View className="flex-1 bg-background" />}
    </Animated.View>
  );
}
