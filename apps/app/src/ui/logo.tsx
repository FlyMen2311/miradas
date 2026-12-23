import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';

const CLOSE = { duration: 180, easing: Easing.in(Easing.quad) };
const OPEN = { duration: 220, easing: Easing.out(Easing.quad) };

/**
 * The logo: a face that winks (docs/diseno.md). It starts with both eyes open and closes the right one: `once`, and it
 * stays as the logo is, or now and then. With reduced motion it is the logo, still.
 */
export function Logo({
  size,
  wink = 'often',
  onWinked,
}: {
  size: number;
  wink?: 'once' | 'often';
  /** Each time it has closed the eye. Never with reduced motion. */
  onWinked?: () => void;
}) {
  const still = useReducedMotion();
  // 1 is open, 0 is closed.
  const lid = useSharedValue(still ? 0 : 1);
  const face = String(useCSSVariable('--color-logo') ?? 'transparent');
  const ink = String(useCSSVariable('--color-logo-ink') ?? 'transparent');

  useEffect(() => {
    if (still) return;
    const close = withDelay(
      700,
      withTiming(0, CLOSE, (finished) => {
        // Told by the animation and not by a clock: while the app starts, frames come late.
        if (finished && onWinked) runOnJS(onWinked)();
      }),
    );
    lid.value =
      wink === 'once'
        ? close
        : withRepeat(withSequence(close, withDelay(2400, withTiming(1, OPEN))), -1);
  }, [still, wink, lid, onWinked]);

  const open = useAnimatedStyle(() => ({
    opacity: lid.value > 0.12 ? 1 : 0,
    transform: [{ scaleY: lid.value }],
  }));
  const closed = useAnimatedStyle(() => ({
    opacity: lid.value > 0.12 ? 0 : 1,
  }));
  const whole = { position: 'absolute', width: size, height: size } as const;
  return (
    <View
      style={{ width: size, height: size }}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Circle cx={50} cy={50} r={50} fill={face} />
        <Circle cx={29} cy={38} r={8} fill={ink} />
        <Path
          d="M29.5 60q18 16 36 0"
          fill="none"
          stroke={ink}
          strokeWidth={7.5}
          strokeLinecap="round"
        />
      </Svg>
      <Animated.View style={[whole, closed]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Path
            d="M55 40.5q11-10 22 0"
            fill="none"
            stroke={ink}
            strokeWidth={7.5}
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: size * 0.58,
            top: size * 0.3,
            width: size * 0.16,
            height: size * 0.16,
            borderRadius: size * 0.08,
            backgroundColor: ink,
          },
          open,
        ]}
      />
    </View>
  );
}
