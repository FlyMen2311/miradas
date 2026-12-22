import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, View } from 'react-native';
import { SafeAreaView as NativeSafeAreaView } from 'react-native-safe-area-context';
import { withUniwind } from 'uniwind';
import { Button } from '@/ui/button';
import { Text } from '@/ui/text';
import { useVisibility } from './use-visibility';
import { visibility } from './visibility';
import { minutesLeft } from './visibility-state';

const SafeAreaView = withUniwind(NativeSafeAreaView);

/** Under every screen with a session: that one is visible and how to stop, or why it ended (FR-003, FR-012). */
export function VisibilityBar() {
  const { t } = useTranslation();
  const state = useVisibility();
  const until = state.status === 'visible' ? state.until : null;
  const ended = state.status === 'hidden' ? state.ended : undefined;
  const now = useNow(until !== null);
  const reason = ended && t(`visibility.ended.${ended}`);

  useEffect(() => {
    if (reason) AccessibilityInfo.announceForAccessibility(reason);
  }, [reason]);

  useEffect(() => {
    if (until !== null && now >= until) void visibility.refresh();
  }, [until, now]);

  if (until === null && !reason) return null;
  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} className="bg-glass-solid">
      <View className="gap-3 border-t border-glass-border px-6 py-3">
        <Text>
          {until === null ? reason : t('visibility.bar.left', { count: minutesLeft(until, now) })}
        </Text>
        {until === null ? (
          <Button
            kind="secondary"
            label={t('visibility.understood')}
            onPress={() => void visibility.dismiss()}
          />
        ) : (
          <Button label={t('visibility.hide')} onPress={() => void visibility.hide()} />
        )}
      </View>
    </SafeAreaView>
  );
}

function useNow(running: boolean): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 5_000);
    return () => clearInterval(timer);
  }, [running]);
  return now;
}
