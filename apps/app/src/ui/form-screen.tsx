import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { SafeAreaView as NativeSafeAreaView } from 'react-native-safe-area-context';
import { withUniwind } from 'uniwind';
import { GlassPanel, GlassScreen } from './glass-panel';
import { Text } from './text';

// A native view from another library: Uniwind only reads className on it through withUniwind.
const SafeAreaView = withUniwind(NativeSafeAreaView);

/** A screen that asks for something: title, explanation and a panel with the fields, above the keyboard. */
export function FormScreen({
  title,
  body,
  footer,
  children,
}: {
  title: string;
  body?: string;
  /** Under the content, always in sight. */
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <GlassScreen>
      <SafeAreaView className="flex-1">
        <KeyboardAvoidingView className="flex-1" behavior="padding">
          <ScrollView
            contentContainerClassName="grow justify-center gap-6 px-6 py-8"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View className="gap-3">
              <Text variant="title">{title}</Text>
              {body && <Text variant="muted">{body}</Text>}
            </View>
            <GlassPanel className="gap-3 p-5">{children}</GlassPanel>
          </ScrollView>
        </KeyboardAvoidingView>
        {footer}
      </SafeAreaView>
    </GlassScreen>
  );
}
