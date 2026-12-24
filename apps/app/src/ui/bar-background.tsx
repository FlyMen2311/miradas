import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Behind a bar at the top or the foot of a screen: its colour goes on to the edge, under the clock or the gestures. */
export function BarBackground({ side }: { side: 'top' | 'bottom' }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="none"
      className="absolute inset-0 bg-glass-solid"
      style={side === 'top' ? { top: -insets.top } : { bottom: -insets.bottom }}
    />
  );
}
