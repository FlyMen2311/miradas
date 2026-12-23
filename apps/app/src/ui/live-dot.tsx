import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

const BEAT = 1800;

/** Something is going on right now: a dot from which a ring grows and fades. Only the dot with reduced motion. */
export function LiveDot() {
  const still = useReducedMotion();
  const beat = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    beat.value = withRepeat(withTiming(1, { duration: BEAT, easing: Easing.out(Easing.quad) }), -1);
    return () => {
      beat.value = 0;
    };
  }, [still, beat]);
  const ring = useAnimatedStyle(() => ({
    opacity: still ? 0 : 0.5 * (1 - beat.value),
    transform: [{ scale: 1 + beat.value * 1.8 }],
  }));
  return (
    <View className="h-2.5 w-2.5" accessibilityElementsHidden importantForAccessibility="no">
      <Animated.View className="absolute h-2.5 w-2.5 rounded-full bg-accent" style={ring} />
      <View className="h-2.5 w-2.5 rounded-full bg-accent" />
    </View>
  );
}
