import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, View } from 'react-native';
import { SafeAreaView as NativeSafeAreaView } from 'react-native-safe-area-context';
import { withUniwind } from 'uniwind';
import { Button } from '@/ui/button';
import { LiveDot } from '@/ui/live-dot';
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
      <View className="gap-3 border-t border-glass-border px-5 py-2">
        {until === null ? (
          // The reason and its buttons beside it, or under it when they do not fit.
          <View className="flex-row flex-wrap items-center justify-end gap-3">
            <Text variant="small" className="min-w-48 flex-1">
              {reason}
            </Text>
            {explain && (
              <Button
                kind="small"
                label={t('nearby.disappear.action')}
                onPress={() => {
                  setByHand(false);
                  router.push('/cerca/desaparecer');
                }}
              />
            )}
            <Button
              kind="small"
              label={t('visibility.understood')}
              onPress={() => {
                setByHand(false);
                void visibility.dismiss();
              }}
            />
          </View>
        ) : (
          // One line, or two with large text: the button never leaves the screen.
          <View className="flex-row flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <View className="shrink flex-row items-center gap-2.5">
              <LiveDot />
              <Text variant="small" className="shrink">
                {t('visibility.bar.left', { count: minutesLeft(until, now) })}
              </Text>
            </View>
            <Button kind="small" label={t('visibility.hide')} onPress={hide} />
          </View>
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
