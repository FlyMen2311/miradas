import { useTranslation } from 'react-i18next';
import { Button } from './button';

/** Leaves a change without making it; disabled while it is being sent, when it is too late to say so. */
export function CancelButton({ disabled, onPress }: { disabled: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Button kind="secondary" label={t('profile.cancel')} disabled={disabled} onPress={onPress} />
  );
}
