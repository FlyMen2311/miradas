import { acceptLook, type Person, passLook, undoPassLook } from '@miradas/api-client';
import { useRouter } from 'expo-router';
import Eye from 'lucide-react-native/icons/eye';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo } from 'react-native';
import { answered } from '@/features/api/answered';
import { useSend } from '@/features/nearby/use-send';
import { useFailed } from '@/features/standing/standing';
import { Button } from '@/ui/button';
import { Text } from '@/ui/text';
import { looks, meeting, received } from './looks';

/** Accept, or let pass, which nobody is told and can be undone (story 2). */
export function ReceivedActions({ person }: { person: Person | undefined }) {
  const { t } = useTranslation();
  const trouble = useFailed();
  const router = useRouter();
  const [passed, setPassed] = useState<Person>();
  const [accepting, setAccepting] = useState(false);
  const [notice, setNotice] = useState<string>();
  const asked = useRef(false);
  const { busy, message, send } = useSend({ gone: t('looks.over'), failed: trouble });

  const accept = async ({ id }: Person) => {
    if (asked.current) return;
    asked.current = true;
    setAccepting(true);
    setNotice(undefined);
    const answer = await answered((signal) => acceptLook({ path: { id }, signal }));
    asked.current = false;
    setAccepting(false);
    if (answer?.data) {
      received.drop(id);
      meeting.person = answer.data;
      router.push('/miradas/nueva');
      return;
    }
    const gone = answer?.response?.status === 404;
    const text = gone ? t('looks.over') : trouble;
    setNotice(text);
    AccessibilityInfo.announceForAccessibility(text);
    if (gone) received.drop(id);
  };
  const pass = async (who: Person) => {
    setNotice(undefined);
    const result = await send((signal) => passLook({ path: { id: who.id }, signal }));
    if (result !== 'done' && result !== 'gone') return;
    received.drop(who.id);
    void looks.refresh();
    if (result === 'gone') return;
    setPassed(who);
    AccessibilityInfo.announceForAccessibility(t('looks.passed', { name: who.name }));
  };
  const undo = async ({ id }: Person) => {
    const result = await send((signal) => undoPassLook({ path: { id }, signal }));
    if (result !== 'done' && result !== 'gone') return;
    setPassed(undefined);
    await Promise.all([received.refresh(), looks.refresh()]);
  };

  const waiting = busy || accepting;
  const text = notice ?? message;
  return (
    <>
      {text && (
        <Text accessibilityLiveRegion="polite" variant="strong">
          {text}
        </Text>
      )}
      {passed && (
        <>
          <Text>{t('looks.passed', { name: passed.name })}</Text>
          <Button
            kind="secondary"
            label={t('nearby.undo')}
            disabled={waiting}
            onPress={() => undo(passed)}
          />
        </>
      )}
      {person && (
        <>
          <Button
            icon={Eye}
            label={t(accepting ? 'nearby.sending' : 'looks.accept')}
            disabled={waiting}
            onPress={() => accept(person)}
          />
          <Button
            kind="secondary"
            label={t('looks.pass')}
            disabled={waiting}
            onPress={() => pass(person)}
          />
        </>
      )}
    </>
  );
}
