import { type Chat, endChat } from '@miradas/api-client';
import { useTranslation } from 'react-i18next';
import { useBack, useSend } from '@/features/nearby/use-send';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';

/** Says what is lost before undoing the contact (story 3). */
export function EndChatScreen({
  chat,
  onEnded,
  onClose,
}: {
  chat: Chat;
  onEnded: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { busy, message, send } = useSend({ gone: t('nearby.failed'), failed: t('nearby.failed') });
  useBack(onClose);

  const confirm = async () => {
    if ((await send((signal) => endChat({ path: { id: chat.id }, signal }))) === 'done') onEnded();
  };
  return (
    <FormScreen title={t('chat.end.title', { name: chat.name })} body={t('chat.end.body')}>
      {message && (
        <Text accessibilityLiveRegion="polite" variant="strong">
          {message}
        </Text>
      )}
      <Button
        label={t(busy ? 'nearby.sending' : 'chat.end.confirm')}
        disabled={busy}
        onPress={confirm}
      />
      <Button kind="secondary" label={t('nearby.cancel')} disabled={busy} onPress={onClose} />
    </FormScreen>
  );
}
