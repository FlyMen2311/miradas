import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { SafeAreaView as NativeSafeAreaView } from 'react-native-safe-area-context';
import { withUniwind } from 'uniwind';
import { ServerNotice } from '@/features/server-status/server-notice';
import { useServerStatus } from '@/features/server-status/use-server-status';
import { Button } from '@/ui/button';
import { GlassScreen } from '@/ui/glass-panel';
import { Radar } from '@/ui/radar';
import { Rise } from '@/ui/rise';
import { Text } from '@/ui/text';

// A native view from another library: Uniwind only reads className on it through withUniwind.
const SafeAreaView = withUniwind(NativeSafeAreaView);

export function WelcomeScreen() {
  const { t } = useTranslation();
  const server = useServerStatus();
  const router = useRouter();
  // One code by mail both creates the account and opens it again.
  const signIn = () => router.push('/entrar');

  return (
    <GlassScreen>
      <SafeAreaView className="flex-1">
        <ScrollView
          contentContainerClassName="grow justify-end gap-6 px-6 pb-6 pt-12"
          showsVerticalScrollIndicator={false}
        >
          <View className="grow justify-center">
            <Radar searching />
          </View>
          <Rise order={0} className="gap-3">
            <Text variant="display">{t('welcome.name')}</Text>
            {/* Two even lines, instead of a last word on its own. */}
            <Text variant="muted" textBreakStrategy="balanced">
              {t('welcome.tagline')}
            </Text>
          </Rise>

          <ServerNotice status={server.status} onRetry={server.retry} />

          <Rise order={1} className="gap-2">
            <Button label={t('welcome.createAccount')} onPress={signIn} />
            <Button kind="quiet" label={t('welcome.signIn')} onPress={signIn} />
          </Rise>
        </ScrollView>
      </SafeAreaView>
    </GlassScreen>
  );
}
