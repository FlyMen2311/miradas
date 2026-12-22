import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';

/** Why sign-up stops for someone under 18. It needs no session: the account is already gone. */
export function UnderageScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <FormScreen title={t('underage.title')}>
      <Text>{t('underage.body')}</Text>
      <Button label={t('underage.back')} onPress={() => router.replace('/')} />
    </FormScreen>
  );
}
