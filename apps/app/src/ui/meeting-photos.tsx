import { type ReactNode, useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

/** Where each bubble goes, in points, and its colour. */
const BUBBLES = [
  { x: -120, y: -70, size: 22, colour: 'bg-blob-1' },
  { x: 110, y: -90, size: 16, colour: 'bg-blob-2' },
  { x: -80, y: 90, size: 14, colour: 'bg-blob-3' },
  { x: 90, y: 80, size: 24, colour: 'bg-blob-1' },
  { x: 0, y: -115, size: 18, colour: 'bg-blob-3' },
  { x: 20, y: 110, size: 12, colour: 'bg-blob-2' },
  { x: -150, y: 10, size: 12, colour: 'bg-alert' },
  { x: 150, y: -5, size: 14, colour: 'bg-alert' },
  { x: -55, y: -130, size: 12, colour: 'bg-accent' },
  { x: 60, y: -135, size: 14, colour: 'bg-blob-2' },
  { x: -140, y: 65, size: 18, colour: 'bg-blob-2' },
  { x: 135, y: 45, size: 12, colour: 'bg-accent' },
] as const;

/** The two photos come from the sides, meet, and bubbles come out (docs/diseno.md). Already together if nothing moves. */
export function MeetingPhotos({ left, right }: { left: ReactNode; right: ReactNode }) {
  const still = useReducedMotion();
  const meet = useSharedValue(still ? 1 : 0);
  const burst = useSharedValue(0);

  useEffect(() => {
    if (still) return;
    meet.value = withSpring(1, { damping: 11, stiffness: 90 });
    burst.value = withDelay(
      450,
      withTiming(1, { duration: 1200, easing: Easing.out(Easing.quad) }),
    );
  }, [still, meet, burst]);

  const fromLeft = useAnimatedStyle(() => ({
    opacity: Math.min(meet.value, 1),
    transform: [{ translateX: (meet.value - 1) * 160 }, { rotateZ: '-6deg' }],
  }));
  const fromRight = useAnimatedStyle(() => ({
    opacity: Math.min(meet.value, 1),
    transform: [{ translateX: (1 - meet.value) * 160 }, { rotateZ: '6deg' }],
  }));
  return (
    <View className="flex-row items-center justify-center py-6">
      {!still &&
        BUBBLES.map((bubble) => (
          <Bubble key={`${bubble.x},${bubble.y}`} {...bubble} burst={burst} />
        ))}
      <Animated.View className="-mr-3 w-1/2" style={fromLeft}>
        {left}
      </Animated.View>
      <Animated.View className="-ml-3 w-1/2" style={fromRight}>
        {right}
      </Animated.View>
    </View>
  );
}

function Bubble({
  x,
  y,
  size,
  colour,
  burst,
}: (typeof BUBBLES)[number] & { burst: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({
    opacity: burst.value === 0 ? 0 : 1 - burst.value,
    transform: [{ translateX: x * burst.value }, { translateY: y * burst.value }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      className={`absolute z-10 rounded-full ${colour}`}
      style={[{ width: size, height: size }, style]}
    />
  );
}
