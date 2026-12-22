import { useTranslation } from 'react-i18next';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';

/** Where a signed-in person lands; the registration steps of stories 2 to 4 take its place. */
export default function SignedIn() {
  const { t } = useTranslation();
  return (
    <FormScreen title={t('signedIn.title')}>
      <Text>{t('signedIn.body')}</Text>
    </FormScreen>
  );
}
