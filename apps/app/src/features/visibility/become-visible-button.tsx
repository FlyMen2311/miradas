import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/ui/button';
import { useVisibility } from './use-visibility';

export function BecomeVisibleButton() {
  const { t } = useTranslation();
  const router = useRouter();
  // While visible, the bar under the screen is what matters.
  if (useVisibility().status === 'visible') return null;
  return <Button label={t('visibility.become')} onPress={() => router.push('/visible')} />;
}
