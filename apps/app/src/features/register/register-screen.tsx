import { useTranslation } from 'react-i18next';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';
import { BirthDateScreen } from './birth-date-screen';
import { useMe } from './use-me';

/** Where a signed-in person lands: the question sign-up is at, according to what the server already has. */
export function RegisterScreen() {
  const { t } = useTranslation();
  const { state, reload } = useMe();

  if (state.status === 'loading') {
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
  if (!state.me.birthDate) return <BirthDateScreen onSaved={reload} />;

  // Stories 3 and 4 add the rest of the questions and the photo here.
  return (
    <FormScreen title={t('signedIn.title')}>
      <Text>{t('signedIn.body')}</Text>
    </FormScreen>
  );
}
