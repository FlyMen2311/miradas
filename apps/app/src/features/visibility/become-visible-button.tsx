import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/ui/button';
import { useVisibility } from './use-visibility';

/** `quiet`: when the screen already has its main button. */
export function BecomeVisibleButton({ quiet = false }: { quiet?: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  // While visible, the bar under the screen is what matters.
  if (useVisibility().status === 'visible') return null;
  return (
    <Button
      kind={quiet ? 'secondary' : 'primary'}
      label={t('visibility.become')}
      onPress={() => router.push('/visible')}
    />
  );
}
