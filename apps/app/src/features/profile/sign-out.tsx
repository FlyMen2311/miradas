import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo } from 'react-native';
import { signOutHere } from '@/features/auth/auth-client';
import { hideHere } from '@/features/visibility/visibility';
import { Button } from '@/ui/button';
import { Text } from '@/ui/text';

/** Closes the session here and on the server. Without a connection it says so, instead of leaving it open there. */
export function SignOut({ quiet = false }: { quiet?: boolean }) {
  const { t } = useTranslation();
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const signOut = async () => {
    setState('busy');
    const closed = await signOutHere(hideHere);
    if (!closed) {
      AccessibilityInfo.announceForAccessibility(t('profile.signOut.failed'));
      setState('failed');
    }
  };
  return (
    <>
      {state === 'failed' && (
        <Text accessibilityLiveRegion="polite" variant="strong">
          {t('profile.signOut.failed')}
        </Text>
      )}
      <Button
        kind={quiet ? 'quiet' : 'secondary'}
        label={t('profile.signOut.action')}
        disabled={state === 'busy'}
        onPress={signOut}
      />
    </>
  );
}
