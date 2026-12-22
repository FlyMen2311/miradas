import { type ReactNode, useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

const RINGS = [0, 1, 2];

/** Rings that leave what is inside and fade, once: a look on its way (docs/diseno.md). Still with reduced motion. */
export function Waves({ children }: { children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  return (
    <View className="items-center justify-center">
      {!reduceMotion && RINGS.map((order) => <Ring key={order} order={order} />)}
      {children}
    </View>
  );
}

function Ring({ order }: { order: number }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withDelay(
      order * 250,
      withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }),
    );
  }, [order, progress]);
  const style = useAnimatedStyle(() => ({
    opacity: progress.value === 0 ? 0 : 1 - progress.value,
    transform: [{ scale: 1 + progress.value * 0.9 }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      className="absolute h-40 w-40 rounded-photo border-2 border-accent"
      style={style}
    />
  );
}
