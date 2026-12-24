import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Text } from './text';

const TRAVEL = 22;

/** Something on or off, saved as it is touched. The side it is on says it, not only its colour. */
export function Toggle({
  label,
  hint,
  on,
  first = false,
  onPress,
}: {
  label: string;
  hint: string;
  on: boolean;
  first?: boolean;
  onPress: () => void;
}) {
  const place = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    place.value = withTiming(on ? 1 : 0, { duration: 180, reduceMotion: ReduceMotion.System });
  }, [on, place]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: place.value * TRAVEL }] }));
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      className={`min-h-button flex-row items-center gap-4 py-3 active:opacity-80 ${first ? '' : 'border-t border-glass-border'}`}
    >
      <View className="flex-1 gap-1">
        <Text variant="strong">{label}</Text>
        <Text variant="caption">{hint}</Text>
      </View>
      <View
        className={`h-8 w-14 justify-center rounded-full border-2 border-text px-1 ${on ? 'bg-text' : 'bg-transparent'}`}
      >
        <Animated.View
          style={knob}
          className={`h-5 w-5 rounded-full ${on ? 'bg-background' : 'bg-text'}`}
        />
      </View>
    </Pressable>
  );
}
