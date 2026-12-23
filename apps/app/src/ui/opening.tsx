import { useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { Logo } from './logo';

/** As the app opens: the logo of the splash screen winks and gives way to the app. Not there with reduced motion. */
export function Opening() {
  const still = useReducedMotion();
  const [gone, setGone] = useState(false);
  const leaving = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ opacity: 1 - leaving.value }));
  const mark = useAnimatedStyle(() => ({ transform: [{ scale: 1 + leaving.value * 0.6 }] }));
  const [leave] = useState(() => () => {
    // Long enough to see the wink.
    leaving.value = withDelay(
      450,
      withTiming(1, { duration: 300 }, () => runOnJS(setGone)(true)),
    );
  });
  if (still || gone) return null;
  return (
    <Animated.View
      // It never takes a tap from the app underneath.
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, style]}
      className="items-center justify-center bg-background"
    >
      <Animated.View style={mark}>
        <Logo size={160} wink="once" onWinked={leave} />
      </Animated.View>
    </Animated.View>
  );
}
