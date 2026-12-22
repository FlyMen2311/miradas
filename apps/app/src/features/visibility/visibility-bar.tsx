import { useRouter } from 'expo-router';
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
  const router = useRouter();
  const state = useVisibility();
  const until = state.status === 'visible' ? state.until : null;
  const ended = state.status === 'hidden' ? state.ended : undefined;
  const now = useNow(until !== null);
  // Hiding by hand does not take one out of the others' «Cerca», and that has to be said (FR-018).
  const [byHand, setByHand] = useState(false);
  const explain = byHand && state.status === 'hidden' && !ended;
  const reason = ended ? t(`visibility.ended.${ended}`) : explain && t('visibility.hidden');

  useEffect(() => {
    if (reason) AccessibilityInfo.announceForAccessibility(reason);
  }, [reason]);

  useEffect(() => {
    if (until !== null && now >= until) void visibility.refresh();
  }, [until, now]);

  useEffect(() => {
    if (until !== null) setByHand(false);
  }, [until]);

  if (until === null && !reason) return null;
  const hide = () => {
    setByHand(true);
    void visibility.hide();
  };
  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} className="bg-glass-solid">
      <View className="gap-3 border-t border-glass-border px-6 py-3">
        <Text>
          {until === null ? reason : t('visibility.bar.left', { count: minutesLeft(until, now) })}
        </Text>
        {explain && (
          <Button
            kind="secondary"
            label={t('nearby.disappear.action')}
            onPress={() => {
              setByHand(false);
              router.push('/cerca/desaparecer');
            }}
          />
        )}
        {until === null ? (
          <Button
            kind="secondary"
            label={t('visibility.understood')}
            onPress={() => {
              setByHand(false);
              void visibility.dismiss();
            }}
          />
        ) : (
          <Button label={t('visibility.hide')} onPress={hide} />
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
