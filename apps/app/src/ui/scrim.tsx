import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';

/** How much it darkens under the words; `contrast.test.ts` checks them over a white photo. */
const DARKEST = 0.66;

/** What darkens the foot of a photo so that words can go straight on it: it fades in above them, never behind them. */
export function Scrim({ children }: { children: ReactNode }) {
  const colour = String(useCSSVariable('--color-scrim') ?? 'transparent');
  return (
    <View pointerEvents="none" className="absolute bottom-0 left-0 right-0">
      <View className="h-20">
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
          <Defs>
            <LinearGradient id="scrim" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colour} stopOpacity={0} />
              <Stop offset="0.5" stopColor={colour} stopOpacity={DARKEST * 0.4} />
              <Stop offset="1" stopColor={colour} stopOpacity={DARKEST} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#scrim)" />
        </Svg>
      </View>
      <View className="gap-1 px-5 pb-5">
        <View className="absolute inset-0 bg-scrim" style={{ opacity: DARKEST }} />
        {children}
      </View>
    </View>
  );
}
