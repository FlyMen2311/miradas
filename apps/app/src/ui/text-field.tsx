import { TextInput, type TextInputProps, View } from 'react-native';
import { Text } from './text';

/** Brisa text field: its label above, what is wrong below, read together by screen readers. */
export function TextField({
  label,
  error,
  ...props
}: TextInputProps & { label: string; error?: string }) {
  return (
    <View className="gap-2">
      <Text>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={error}
        className="min-h-button rounded-button border border-glass-border bg-glass px-5 font-sans text-body text-text"
        placeholderTextColorClassName="accent-text-muted"
        {...props}
      />
      {error && (
        <Text accessibilityLiveRegion="polite" className="font-medium">
          {error}
        </Text>
      )}
    </View>
  );
}
