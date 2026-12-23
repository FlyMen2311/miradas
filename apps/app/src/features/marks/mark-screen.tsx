import { type Me, markPerson, type NearbyPerson, putProfile } from '@miradas/api-client';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo } from 'react-native';
import { answered } from '@/features/api/answered';
import { nearby } from '@/features/nearby/nearby';
import { useBack } from '@/features/nearby/use-send';
import { useFailed } from '@/features/standing/standing';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';
import { type Marked, markedAs, markThem } from './marks-state';

/** Marking someone in secret: what it means, and one tap to confirm. It can be turned on right here (spec 006, D7). */
export function MarkScreen({
  person,
  me,
  onMe,
  onClose,
}: {
  person: NearbyPerson;
  me: Me;
  onMe: (me: Me) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const trouble = useFailed();
  const [state, setState] = useState<'choosing' | 'sending' | Marked>('choosing');
  const sending = useRef(false);
  useBack(onClose);
  const { id, name } = person;
  // The server knows better: it may have been turned off on another phone.
  const on = me.secondChance && state !== 'off';

  const activate = async () => {
    const answer = await answered((signal) => putProfile({ body: { secondChance: true }, signal }));
    if (answer?.data) onMe(answer.data);
    return answer?.data?.secondChance === true;
  };
  const send = async () => {
    const answer = await answered((signal) => markPerson({ path: { id }, signal }));
    return markedAs(answer?.response?.status, answer?.error?.code);
  };
  const confirm = async () => {
    if (sending.current) return;
    sending.current = true;
    setState('sending');
    const result = await markThem(on, activate, send);
    if (result === 'marked' || result === 'gone') await nearby.refresh();
    sending.current = false;
    setState(result);
    if (result !== 'marked') return;
    AccessibilityInfo.announceForAccessibility(t('marks.marked'));
    onClose();
  };

  const busy = state === 'sending';
  const over = state === 'gone' || state === 'full';
  return (
    <FormScreen title={t('marks.markWho', { name })} body={t('marks.explain')}>
      <Text>{t('marks.visible')}</Text>
      {!on && !over && <Text variant="strong">{t('marks.off')}</Text>}
      {(over || state === 'failed') && (
        <Text accessibilityLiveRegion="polite" variant="strong">
          {state === 'failed' ? trouble : t(state === 'gone' ? 'looks.gone' : 'marks.full')}
        </Text>
      )}
      {!over && (
        <Button
          label={t(on ? 'marks.confirm' : 'marks.activate')}
          disabled={busy}
          onPress={confirm}
        />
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
