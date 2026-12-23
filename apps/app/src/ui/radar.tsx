import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Logo } from './logo';

const RINGS = [0, 1 / 3, 2 / 3];

/** The face of the logo, winking now and then. With `searching`, rings leave it: the app is looking for someone near. */
export function Radar({ searching = false }: { searching?: boolean }) {
  const still = useReducedMotion();
  const wave = useSharedValue(0);

  useEffect(() => {
    if (still || !searching) return;
    wave.value = 0;
    wave.value = withRepeat(withTiming(1, { duration: 3600, easing: Easing.linear }), -1);
  }, [still, searching, wave]);

  return (
    <View
      className="h-32 items-center justify-center"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {searching && !still && RINGS.map((from) => <Ring key={from} from={from} wave={wave} />)}
      <Logo size={88} />
    </View>
  );
}

function Ring({ from, wave }: { from: number; wave: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const at = (wave.value + from) % 1;
    return { opacity: (1 - at) * 0.8, transform: [{ scale: 1 + at * 0.9 }] };
  });
  return (
    <Animated.View
      className="absolute h-22 w-22 rounded-full border-2 border-accent"
      style={style}
    />
  );
}
