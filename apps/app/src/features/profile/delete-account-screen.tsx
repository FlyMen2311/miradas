import { deleteMe } from '@miradas/api-client';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo } from 'react-native';
import { answered } from '@/features/api/answered';
import { authClient } from '@/features/auth/auth-client';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';
import { isGone } from './is-gone';

/** The server also takes the photo out of its store before answering. */
const LIMIT_MS = 30_000;

/** What is lost and that it cannot be undone, before deleting the account (story 6). */
export function DeleteAccountScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [state, setState] = useState<'asking' | 'deleting' | 'failed'>('asking');
  const sending = useRef(false);

  useEffect(() => {
    if (state === 'failed') AccessibilityInfo.announceForAccessibility(t('deleteAccount.failed'));
  }, [state, t]);

  const remove = async () => {
    if (sending.current) return;
    sending.current = true;
    setState('deleting');
    const answer = await answered((signal) => deleteMe({ signal }), LIMIT_MS);
    if (isGone(answer?.response?.status)) {
      AccessibilityInfo.announceForAccessibility(t('deleteAccount.done'));
      // Forgets the session on the phone too; the welcome screen takes over.
      await authClient.signOut();
      return;
    }
    sending.current = false;
    setState('failed');
  };

  const busy = state === 'deleting';
  return (
    <FormScreen title={t('deleteAccount.title')} body={t('deleteAccount.body')}>
      {state === 'failed' && (
        <Text accessibilityLiveRegion="polite" className="font-medium">
          {t('deleteAccount.failed')}
        </Text>
      )}
      <Button
        label={t(busy ? 'deleteAccount.busy' : 'deleteAccount.confirm')}
        disabled={busy}
        onPress={remove}
      />
      <Button
        kind="secondary"
        label={t('deleteAccount.keep')}
        disabled={busy}
        onPress={() => router.back()}
      />
    </FormScreen>
  );
}
