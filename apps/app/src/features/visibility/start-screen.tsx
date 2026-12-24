import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Platform, View } from 'react-native';
import { AskNoticesScreen } from '@/features/notices/ask-screen';
import { useNoticesQuestion } from '@/features/notices/use-notices';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { GlassPanel } from '@/ui/glass-panel';
import { Text } from '@/ui/text';
import { TimeButton } from '@/ui/time-button';
import { Toggle } from '@/ui/toggle';
import { PermissionScreen } from './permission-screen';
import { useLocationAccess } from './use-location-access';
import { visibility } from './visibility';
import type { Minutes } from './visibility-state';

const DURATIONS: Minutes[] = [30, 60, 120];
/** What closing the app does is different in each system (research D15). */
const CLOSING =
  Platform.OS === 'ios' ? 'visibility.start.closing.ios' : 'visibility.start.closing.android';

/** Each duration starts at once: three taps from opening the app, «Voy de viaje» included (SC-001). */
export function StartScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { access, ask } = useLocationAccess();
  const [travelling, setTravelling] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const starting = useRef(false);
  const notices = useNoticesQuestion();

  if (!access || notices.pending === undefined)
    return <FormScreen title={t('register.loading')}>{null}</FormScreen>;
  if (access !== 'ready') return <PermissionScreen access={access} onAsk={() => void ask()} />;
  // The fixed notice that one is visible needs the same permission.
  if (notices.pending) return <AskNoticesScreen onDone={notices.done} />;

  const start = async (minutes: Minutes) => {
    if (starting.current) return;
    starting.current = true;
    setBusy(true);
    setError(undefined);
    const result = await visibility.start(minutes, travelling);
    starting.current = false;
    setBusy(false);
    if (result === 'started') return router.back();
    const message = t(`visibility.start.error.${result}`);
    setError(message);
    AccessibilityInfo.announceForAccessibility(message);
  };

  return (
    <FormScreen loose title={t('visibility.start.title')} body={t('visibility.start.body')}>
      {/* The answer to the title comes first, all three in sight. In a column when large letters need it. */}
      <View className="flex-row flex-wrap gap-3">
        {DURATIONS.map((minutes, place) => (
          <TimeButton
            key={minutes}
            // The shortest leads: the one that shows someone the least.
            strong={place === 0}
            label={t(`visibility.start.minutes.${minutes}`)}
            amount={t(`visibility.start.amount.${minutes}`)}
            unit={t(`visibility.start.unit.${minutes}`)}
            disabled={busy}
            onPress={() => void start(minutes)}
          />
        ))}
      </View>
      {error && (
        <Text variant="strong" accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
      <GlassPanel className="gap-2 px-5 py-2">
        <Toggle
          first
          label={t('visibility.start.travelling')}
          hint={t('visibility.start.travellingBody')}
          on={travelling}
          onPress={() => setTravelling(!travelling)}
        />
      </GlassPanel>
      <Text variant="caption" className="px-1">
        {t(CLOSING)}
      </Text>
      <Button
        kind="quiet"
        label={t('visibility.back')}
        disabled={busy}
        onPress={() => router.back()}
      />
    </FormScreen>
  );
}
