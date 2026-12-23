import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView } from 'react-native';
import { SafeAreaView as NativeSafeAreaView } from 'react-native-safe-area-context';
import { withUniwind } from 'uniwind';
import { GlassPanel, GlassScreen } from './glass-panel';
import { Rise } from './rise';
import { Text } from './text';

// A native view from another library: Uniwind only reads className on it through withUniwind.
const SafeAreaView = withUniwind(NativeSafeAreaView);

/** A screen that asks for something: title, explanation and a panel with the fields, above the keyboard. */
export function FormScreen({
  title,
  body,
  footer,
  bare = false,
  children,
}: {
  title: string;
  body?: string;
  /** Under the content, always in sight. */
  footer?: ReactNode;
  /** From the top and without the panel: for a screen that brings its own. */
  bare?: boolean;
  children: ReactNode;
}) {
  return (
    <GlassScreen>
      <SafeAreaView className="flex-1">
        <KeyboardAvoidingView className="flex-1" behavior="padding">
          <ScrollView
            contentContainerClassName={`grow gap-6 px-6 ${bare ? 'pb-6 pt-4' : 'justify-center py-8'}`}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Rise order={0} className="gap-3">
              <Text variant="title">{title}</Text>
              {body && <Text variant="muted">{body}</Text>}
            </Rise>
            <Rise order={1} className="gap-4">
              {bare ? children : <GlassPanel className="gap-3 p-5">{children}</GlassPanel>}
            </Rise>
          </ScrollView>
        </KeyboardAvoidingView>
        {footer}
      </SafeAreaView>
    </GlassScreen>
  );
}
