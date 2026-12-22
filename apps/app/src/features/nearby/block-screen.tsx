import { block, type Person } from '@miradas/api-client';
import { useTranslation } from 'react-i18next';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';
import { useBack, useSend } from './use-send';

/** Says that it is for good before blocking (story 4). */
export function BlockScreen({
  person,
  onBlocked,
  onClose,
}: {
  person: Person;
  onBlocked: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { busy, message, send } = useSend({ gone: t('nearby.gone'), failed: t('nearby.failed') });
  useBack(onClose);

  const confirm = async () => {
    const body = { ticket: person.ticket };
    if ((await send((signal) => block({ body, signal }))) === 'done') onBlocked();
  };
  return (
    <FormScreen
      title={t('nearby.block.title', { name: person.name })}
      body={t('nearby.block.body')}
    >
      {message && (
        <Text accessibilityLiveRegion="polite" className="font-medium">
          {message}
        </Text>
      )}
      <Button
        label={t(busy ? 'nearby.sending' : 'nearby.block.confirm')}
        disabled={busy}
        onPress={confirm}
      />
      <Button kind="secondary" label={t('nearby.cancel')} disabled={busy} onPress={onClose} />
    </FormScreen>
  );
}
