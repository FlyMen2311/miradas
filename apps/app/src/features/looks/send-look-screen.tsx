import { look, type NearbyPerson } from '@miradas/api-client';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, View } from 'react-native';
import { answered } from '@/features/api/answered';
import { nearby } from '@/features/nearby/nearby';
import { useBack } from '@/features/nearby/use-send';
import { PrivatePhoto } from '@/features/photo/private-photo';
import { useFailed } from '@/features/standing/standing';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';
import { Waves } from '@/ui/waves';
import { looks, useLooks } from './looks';
import { type Sent, sentAs } from './looks-state';

/** «Mirar»: now, or once they have been apart for a while. Two taps from «Cerca» (SC-001). */
export function SendLookScreen({ person, onClose }: { person: NearbyPerson; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const trouble = useFailed();
  const counts = useLooks();
  const [state, setState] = useState<'choosing' | 'sending' | Sent>('choosing');
  const sending = useRef(false);
  useBack(onClose);

  const send = async (when: 'now' | 'apart') => {
    if (sending.current) return;
    sending.current = true;
    setState('sending');
    const answer = await answered((signal) =>
      look({ path: { id: person.id }, body: { when }, signal }),
    );
    sending.current = false;
    const result = sentAs(answer?.response?.status);
    setState(result);
    if (result === 'sent') AccessibilityInfo.announceForAccessibility(t('looks.sent.title'));
    if (result !== 'failed') await Promise.all([looks.refresh(), nearby.refresh()]);
  };

  const { name } = person;
  if (state === 'sent') {
    return (
      <FormScreen title={t('looks.sent.title')} body={t('looks.sent.body')}>
        <View className="items-center py-6">
          <Waves>
            <PrivatePhoto
              path={`/nearby/${person.id}/photo`}
              label={t('nearby.photo', { name })}
              unseen=""
              className="h-40 w-40 rounded-photo"
            />
          </Waves>
        </View>
        <Button label={t('looks.back')} onPress={onClose} />
      </FormScreen>
    );
  }

  const none = state === 'none left' || counts?.left === 0;
  const time =
    counts?.nextAt &&
    new Date(counts.nextAt).toLocaleTimeString(i18n.language, {
      hour: '2-digit',
      minute: '2-digit',
    });
  const busy = state === 'sending';
  return (
    <FormScreen title={t('looks.lookAt', { name })} body={t('looks.explain')}>
      {(state === 'failed' || state === 'gone') && (
        <Text accessibilityLiveRegion="polite" variant="strong">
          {state === 'gone' ? t('looks.gone') : trouble}
        </Text>
      )}
      {none && (
        <>
          <Text accessibilityLiveRegion="polite" variant="strong">
            {t('looks.none.title')}
          </Text>
          <Text>{time ? t('looks.none.until', { time }) : t('looks.none.body')}</Text>
        </>
      )}
      {!none && state !== 'gone' && (
        <>
          {counts && <Text variant="muted">{t('looks.left', { count: counts.left })}</Text>}
          <Button label={t('looks.now.label')} disabled={busy} onPress={() => send('now')} />
          <Text variant="muted">{t('looks.now.explain')}</Text>
          <Button label={t('looks.apart.label')} disabled={busy} onPress={() => send('apart')} />
          <Text variant="muted">{t('looks.apart.explain')}</Text>
        </>
      )}
      <Button
        kind="secondary"
        label={t(busy ? 'nearby.sending' : 'looks.back')}
        disabled={busy}
        onPress={onClose}
      />
    </FormScreen>
  );
}
