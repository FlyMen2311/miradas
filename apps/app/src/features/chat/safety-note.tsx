import { useTranslation } from 'react-i18next';
import { Button } from '@/ui/button';
import { GlassPanel } from '@/ui/glass-panel';
import { Text } from '@/ui/text';

/** The first time that a chat is opened (FR-014). */
export function SafetyNote({ onRead }: { onRead: () => void }) {
  const { t } = useTranslation();
  return (
    <GlassPanel className="gap-2 p-5">
      <Text variant="heading">{t('chat.safety.title')}</Text>
      <Text>{t('chat.safety.money')}</Text>
      <Text>{t('chat.safety.meet')}</Text>
      <Text>{t('chat.safety.report')}</Text>
      <Button kind="secondary" label={t('chat.safety.ok')} onPress={onRead} />
    </GlassPanel>
  );
}
