import { createContext, useContext } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** How far along one is in something of several screens; each FormScreen inside shows it at the top. */
export const ProgressContext = createContext<{ at: number; of: number; label: string } | null>(
  null,
);

/** One mark for each step, those done and the current one filled. Read as a whole, with its label. */
export function Progress() {
  const insets = useSafeAreaInsets();
  const progress = useContext(ProgressContext);
  if (!progress) return null;
  const { at, of, label } = progress;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: of, now: at }}
      pointerEvents="none"
      className="absolute left-6 right-6 flex-row gap-1.5"
      style={{ top: insets.top + 12 }}
    >
      {Array.from({ length: of }, (_, place) => place + 1).map((step) => (
        <View
          key={step}
          className={`h-1.5 flex-1 rounded-full ${step <= at ? 'bg-text' : 'bg-marked'}`}
        />
      ))}
    </View>
  );
}
