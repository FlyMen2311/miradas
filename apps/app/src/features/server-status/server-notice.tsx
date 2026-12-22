import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, ActivityIndicator, View } from 'react-native';
import { useCSSVariable } from 'uniwind';
import { Button } from '@/ui/button';
import { GlassPanel } from '@/ui/glass-panel';
import { Text } from '@/ui/text';
import type { ServerStatus } from './server-status';

/** What the welcome shows about the connection: a quiet line while checking, a notice with «Reintentar» if down. */
export function ServerNotice({ status, onRetry }: { status: ServerStatus; onRetry: () => void }) {
  const { t } = useTranslation();
  const accent = String(useCSSVariable('--color-accent') ?? '');

  useEffect(() => {
    if (status === 'unreachable') {
      AccessibilityInfo.announceForAccessibility(
        `${t('serverStatus.down.title')}. ${t('serverStatus.down.body')}`,
      );
    }
  }, [status, t]);

  if (status === 'ready') return null;

  if (status === 'checking') {
    return (
      <View className="flex-row items-center gap-2" accessibilityLiveRegion="polite">
        <ActivityIndicator color={accent} accessibilityElementsHidden />
        <Text variant="caption">{t('serverStatus.checking')}</Text>
      </View>
    );
  }

  // No entering fade: an error shows at once. On the CI emulator a fade-in mounted after the first render stayed at
  // opacity 0, leaving an empty gap where the notice was.
  return (
    <GlassPanel className="gap-3 p-5" accessibilityLiveRegion="assertive">
      <Text className="font-medium">{t('serverStatus.down.title')}</Text>
      <Text variant="muted">{t('serverStatus.down.body')}</Text>
      <Button kind="secondary" label={t('serverStatus.down.retry')} onPress={onRetry} />
    </GlassPanel>
  );
}
