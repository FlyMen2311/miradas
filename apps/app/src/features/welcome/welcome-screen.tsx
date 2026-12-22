import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, ScrollView, View } from 'react-native';
import { SafeAreaView as NativeSafeAreaView } from 'react-native-safe-area-context';
import { withUniwind } from 'uniwind';
import { ServerNotice } from '@/features/server-status/server-notice';
import { useServerStatus } from '@/features/server-status/use-server-status';
import { Button } from '@/ui/button';
import { GlassPanel, GlassScreen } from '@/ui/glass-panel';
import { Rise } from '@/ui/rise';
import { Text } from '@/ui/text';

// A native view from another library: Uniwind only reads className on it through withUniwind.
const SafeAreaView = withUniwind(NativeSafeAreaView);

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
          <Rise order={0} className="gap-3">
            <Text variant="title">{t('welcome.name')}</Text>
            <Text variant="muted">{t('welcome.tagline')}</Text>
          </Rise>

          <ServerNotice status={server.status} onRetry={server.retry} />

          <Rise order={1}>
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
          </Rise>
        </ScrollView>
      </SafeAreaView>
    </GlassScreen>
  );
}
