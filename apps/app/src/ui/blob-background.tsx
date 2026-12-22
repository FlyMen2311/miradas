import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';

/**
 * Brisa's drifting blobs (docs/diseno.md, research D4): radial gradients give the soft edge without a blur filter,
 * and only translation and scale move, on the UI thread. With reduced motion they stay still.
 */
type Blob = {
  token: '--color-blob-1' | '--color-blob-2' | '--color-blob-3';
  /** Diameter, as a share of the screen width. */
  size: number;
  /** Top-left corner, as shares of the screen width and height. */
  left: number;
  top: number;
  /** Drift over one half cycle, as shares of the screen width. */
  driftX: number;
  driftY: number;
  /** Milliseconds for one way of the drift; a full cycle is between 14 and 19 s. */
  halfCycle: number;
};

const BLOBS: readonly Blob[] = [
  {
    token: '--color-blob-1',
    size: 1.1,
    left: -0.35,
    top: -0.12,
    driftX: 0.14,
    driftY: 0.08,
    halfCycle: 7000,
  },
  {
    token: '--color-blob-2',
    size: 1.0,
    left: 0.35,
    top: 0.28,
    driftX: -0.12,
    driftY: 0.1,
    halfCycle: 8500,
  },
  {
    token: '--color-blob-3',
    size: 0.9,
    left: -0.2,
    top: 0.62,
    driftX: 0.1,
    driftY: -0.12,
    halfCycle: 9500,
  },
];

export function BlobBackground() {
  const { width, height } = useWindowDimensions();
  return (
    <View
      style={StyleSheet.absoluteFill}
      className="bg-background"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {BLOBS.map((blob) => (
        <DriftingBlob key={blob.token} blob={blob} width={width} height={height} />
      ))}
    </View>
  );
}

function DriftingBlob({ blob, width, height }: { blob: Blob; width: number; height: number }) {
  const color = String(useCSSVariable(blob.token) ?? 'transparent');
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      progress.value = 0;
      return;
    }
    progress.value = withRepeat(
      withTiming(1, { duration: blob.halfCycle, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
  }, [reduceMotion, blob.halfCycle, progress]);

  const drift = useAnimatedStyle(() => ({
    transform: [
      { translateX: blob.driftX * width * progress.value },
      { translateY: blob.driftY * width * progress.value },
      { scale: 1 + 0.08 * progress.value },
    ],
  }));

  const diameter = blob.size * width;
  const gradientId = `blob-${blob.token}`;
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: blob.left * width, top: blob.top * height },
        { width: diameter, height: diameter },
        drift,
      ]}
    >
      <Svg width={diameter} height={diameter}>
        <Defs>
          <RadialGradient id={gradientId} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={0.85} />
            <Stop offset="0.55" stopColor={color} stopOpacity={0.45} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={diameter / 2} cy={diameter / 2} r={diameter / 2} fill={`url(#${gradientId})`} />
      </Svg>
    </Animated.View>
  );
}
