import type { Me } from '@miradas/api-client';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useStandingAsked } from '@/features/standing/standing';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';
import { useMe } from './use-me';

/** What a screen about the person's own account shows: loading, the failure with a way to retry, or the content. */
export function MeScreen({
  children,
}: {
  children: (me: Me, actions: { replace: (me: Me) => void; reload: () => void }) => ReactNode;
}) {
  const { t } = useTranslation();
  const { state, reload, replace } = useMe();

  const asked = useStandingAsked();

  // The rules come before the questions: without this, the first of them would be seen for an instant.
  if (state.status === 'loading' || !asked) {
    return (
      <FormScreen title={t('register.loading')}>
        <Text accessibilityLiveRegion="polite">{t('register.loadingBody')}</Text>
      </FormScreen>
    );
  }
  if (state.status === 'error') {
    return (
      <FormScreen title={t('serverStatus.down.title')} body={t('serverStatus.down.body')}>
        <Button label={t('serverStatus.down.retry')} onPress={reload} />
      </FormScreen>
    );
  }
  return children(state.me, { replace, reload });
}
