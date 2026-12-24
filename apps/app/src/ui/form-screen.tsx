import { type ReactNode, useRef } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { SafeAreaView as NativeSafeAreaView } from 'react-native-safe-area-context';
import { withUniwind } from 'uniwind';
import { EdgeFade, FADE } from './edge-fade';
import { GlassPanel, GlassScreen } from './glass-panel';
import { hiddenContent } from './hidden-content';
import { Progress } from './progress';
import { Rise } from './rise';
import { Text } from './text';

// A native view from another library: Uniwind only reads className on it through withUniwind.
const SafeAreaView = withUniwind(NativeSafeAreaView);

/** A screen that asks for something: title, explanation and a panel with the fields, above the keyboard. */
export function FormScreen({
  title,
  body,
  lead,
  footer,
  bare = false,
  loose = false,
  children,
}: {
  title: string;
  body?: string;
  /** Over the title: who it is about. */
  lead?: ReactNode;
  /** Under the content, always in sight. */
  footer?: ReactNode;
  /** From the top and without the panel: for a screen that brings its own. */
  bare?: boolean;
  /** Without the panel, but in its place: for cards of their own. */
  loose?: boolean;
  children: ReactNode;
}) {
  const sizes = useRef({ offset: 0, height: 0, content: 0 });
  const above = useSharedValue(0);
  const below = useSharedValue(0);
  const measure = (change: Partial<typeof sizes.current>) => {
    Object.assign(sizes.current, change);
    const hidden = hiddenContent(sizes.current, FADE);
    above.value = hidden.above;
    below.value = hidden.below;
  };
  return (
    <GlassScreen>
      <SafeAreaView className="flex-1">
        <KeyboardAvoidingView className="flex-1" behavior="padding">
          <ScrollView
            contentContainerClassName={`grow gap-6 px-6 ${bare ? 'pb-6 pt-4' : 'justify-center py-8'}`}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            scrollEventThrottle={16}
            onScroll={({ nativeEvent }) => measure({ offset: nativeEvent.contentOffset.y })}
            onLayout={({ nativeEvent }) => measure({ height: nativeEvent.layout.height })}
            onContentSizeChange={(_, content) => measure({ content })}
          >
            <Rise order={0} className="gap-3">
              {lead}
              <Text variant="title">{title}</Text>
              {body && <Text variant="muted">{body}</Text>}
            </Rise>
            <Rise order={1} className="gap-4">
              {bare || loose ? children : <GlassPanel className="gap-3 p-5">{children}</GlassPanel>}
            </Rise>
          </ScrollView>
        </KeyboardAvoidingView>
        <EdgeFade side="top" shown={above} />
        <Progress />
        <View>
          <EdgeFade side="bottom" shown={below} />
          {footer}
        </View>
      </SafeAreaView>
    </GlassScreen>
  );
}
