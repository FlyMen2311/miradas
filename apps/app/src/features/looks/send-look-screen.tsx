import { look, type NearbyPerson } from '@miradas/api-client';
import Eye from 'lucide-react-native/icons/eye';
import Footprints from 'lucide-react-native/icons/footprints';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, View } from 'react-native';
import { answered } from '@/features/api/answered';
import { nearby } from '@/features/nearby/nearby';
import { SafetyButtons, type Someone } from '@/features/nearby/safety-buttons';
import { useBack } from '@/features/nearby/use-send';
import { PrivatePhoto } from '@/features/photo/private-photo';
import { useFailed } from '@/features/standing/standing';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { OptionButton } from '@/ui/option-button';
import { Text } from '@/ui/text';
import { Waves } from '@/ui/waves';
import { looks, useLooks } from './looks';
import { type Sent, sentAs } from './looks-state';

/**
 * «Mirar»: now, or once they have been apart for a while. Two taps from «Cerca» (SC-001). Blocking and reporting are
 * in sight here too: someone is seen (principle II).
 */
export function SendLookScreen({
  person,
  onClose,
  onBlock,
  onReport,
}: {
  person: NearbyPerson;
  onClose: () => void;
  onBlock: (person: Someone) => void;
  onReport: (person: Someone) => void;
}) {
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
              className="h-40 w-40 rounded-full"
            />
          </Waves>
        </View>
        <Button label={t('looks.back')} onPress={onClose} />
        <View className="flex-row justify-center">
          <SafetyButtons person={person} who outer="flex-1" onBlock={onBlock} onReport={onReport} />
        </View>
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
    <FormScreen
      loose
      title={t('looks.lookAt', { name })}
      body={t('looks.explain')}
      lead={
        <View className="flex-row items-center justify-between">
          <View className="h-24 w-24 overflow-hidden rounded-full border-2 border-glass-border bg-glass">
            <PrivatePhoto
              path={`/nearby/${person.id}/photo`}
              label={t('nearby.photo', { name })}
              unseen=""
              className="h-full w-full"
            />
          </View>
          <View className="flex-row gap-1">
            <SafetyButtons person={person} who bare onBlock={onBlock} onReport={onReport} />
          </View>
        </View>
      }
    >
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
          <OptionButton
            strong
            icon={Eye}
            label={t('looks.now.label')}
            explain={t('looks.now.explain')}
            disabled={busy}
            onPress={() => send('now')}
          />
          <OptionButton
            icon={Footprints}
            label={t('looks.apart.label')}
            explain={t('looks.apart.explain')}
            disabled={busy}
            onPress={() => send('apart')}
          />
          {counts && (
            <Text variant="muted" className="text-center">
              {t('looks.left', { count: counts.left })}
            </Text>
          )}
        </>
      )}
      <Button
        kind="quiet"
        label={t(busy ? 'nearby.sending' : 'looks.back')}
        disabled={busy}
        onPress={onClose}
      />
    </FormScreen>
  );
}
