import Check from 'lucide-react-native/icons/check';
import { Pressable, View } from 'react-native';
import { Icon } from './icon';
import { Text } from './text';

/** One option to mark: `checkbox` when several can be, `radio` when only one. The mark does not rest on colour alone. */
export function Choice({
  label,
  checked,
  role = 'checkbox',
  onPress,
}: {
  label: string;
  checked: boolean;
  role?: 'checkbox' | 'radio';
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      onPress={onPress}
      className={`min-h-button flex-row items-center gap-3 rounded-button border px-5 py-2 active:opacity-80 ${checked ? 'border-text bg-marked' : 'border-glass-border bg-glass'}`}
    >
      <View
        className={`h-6 w-6 items-center justify-center border-2 ${role === 'radio' ? 'rounded-full border-text' : checked ? 'rounded-md border-button bg-button' : 'rounded-md border-text'}`}
      >
        {checked &&
          (role === 'radio' ? (
            <View className="h-3 w-3 rounded-full bg-text" />
          ) : (
            <Icon of={Check} colour="--color-button-text" size={16} />
          ))}
      </View>
      <Text className="flex-1">{label}</Text>
    </Pressable>
  );
}
