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

const DURATION_MS = 600;
const STAGGER_MS = 80;
const DISTANCE = 25;

/**
 * Rises and fades in, 0.6 s, easing out, 80 ms after the one before (docs/diseno.md). With reduced motion it is a
 * plain view, already in place.
 *
 * Not Reanimated's `entering`: on the CI emulator, with animations off, those layout animations sometimes stayed at
 * opacity 0 and left the welcome blank. A person who turns animations off would have seen the same.
 */
export function Rise({
  order,
  className,
  children,
}: {
  order: number;
  className?: string;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return <View className={className}>{children}</View>;
  return (
    <Rising order={order} className={className}>
      {children}
    </Rising>
  );
}

function Rising({
  order,
  className,
  children,
}: {
  order: number;
  className?: string | undefined;
  children: ReactNode;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      order * STAGGER_MS,
      withTiming(1, { duration: DURATION_MS, easing: Easing.out(Easing.cubic) }),
    );
  }, [order, progress]);

  const style = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * DISTANCE }],
  }));

  return (
    <Animated.View className={className} style={style}>
      {children}
    </Animated.View>
  );
}
