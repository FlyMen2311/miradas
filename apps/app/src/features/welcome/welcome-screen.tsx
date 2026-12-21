import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, ScrollView, View } from 'react-native';
import Animated, { Easing, FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaView as NativeSafeAreaView } from 'react-native-safe-area-context';
import { withUniwind } from 'uniwind';
import { ServerNotice } from '@/features/server-status/server-notice';
import { useServerStatus } from '@/features/server-status/use-server-status';
import { Button } from '@/ui/button';
import { GlassPanel, GlassScreen } from '@/ui/glass-panel';
import { Text } from '@/ui/text';

// A native view from another library: Uniwind only reads className on it through withUniwind.
const SafeAreaView = withUniwind(NativeSafeAreaView);

/** Rise and focus in, 0.6 s, easing out, 80 ms apart; already in place with reduced motion (docs/diseno.md). */
const enter = (order: number) =>
  FadeInDown.duration(600)
    .delay(order * 80)
    .easing(Easing.out(Easing.cubic))
    .reduceMotion(ReduceMotion.System);

export function WelcomeScreen() {
  const { t } = useTranslation();
  const [notice, setNotice] = useState(false);
  const server = useServerStatus();

  const showNotAvailable = () => {
    setNotice(true);
    AccessibilityInfo.announceForAccessibility(t('welcome.notAvailable'));
  };

  return (
    <GlassScreen>
      <SafeAreaView className="flex-1">
        <ScrollView
          contentContainerClassName="grow justify-end gap-6 px-6 pb-6 pt-12"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View entering={enter(0)} className="gap-3">
            <Text variant="title">{t('welcome.name')}</Text>
            <Text variant="muted">{t('welcome.tagline')}</Text>
          </Animated.View>

          <ServerNotice status={server.status} onRetry={server.retry} />

          <Animated.View entering={enter(1)}>
            <GlassPanel className="gap-3 p-5">
              {notice && (
                <View accessibilityLiveRegion="polite" className="gap-3 pb-2">
                  <Text>{t('welcome.notAvailable')}</Text>
                  <Button
                    kind="secondary"
                    label={t('welcome.dismiss')}
                    onPress={() => setNotice(false)}
                  />
                </View>
              )}
              {!notice && (
                <>
                  <Button label={t('welcome.createAccount')} onPress={showNotAvailable} />
                  <Button kind="secondary" label={t('welcome.signIn')} onPress={showNotAvailable} />
                </>
              )}
            </GlassPanel>
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    </GlassScreen>
  );
}
