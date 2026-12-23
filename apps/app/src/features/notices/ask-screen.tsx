import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { GlassPanel } from '@/ui/glass-panel';
import { Text } from '@/ui/text';
import { askPermission, register, setAsked } from './phone';

/** What the notices are for and what they never say, before the system asks. Once (FR-010). */
export function AskNoticesScreen({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const answer = async (yes: boolean) => {
    setBusy(true);
    try {
      await setAsked();
      if (yes && (await askPermission()) === 'allowed') void register();
    } finally {
      // Whatever is answered, everything goes on.
      onDone();
    }
  };
  return (
    <FormScreen title={t('notices.ask.title')} body={t('notices.ask.body')}>
      <GlassPanel className="gap-3 p-5">
        <Text variant="strong">{t('notices.ask.private')}</Text>
        <Text variant="muted">{t('notices.ask.who')}</Text>
      </GlassPanel>
      <Text variant="muted">{t('notices.ask.note')}</Text>
      <View className="gap-3">
        <Button label={t('notices.ask.yes')} disabled={busy} onPress={() => void answer(true)} />
        <Button
          kind="quiet"
          label={t('notices.ask.no')}
          disabled={busy}
          onPress={() => void answer(false)}
        />
      </View>
    </FormScreen>
  );
}
