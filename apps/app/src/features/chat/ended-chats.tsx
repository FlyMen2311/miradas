import type { EndedChat } from '@miradas/api-client';
import Flag from 'lucide-react-native/icons/flag';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { Someone } from '@/features/nearby/safety-buttons';
import { RoundButton } from '@/ui/round-button';
import { Text } from '@/ui/text';

/** Those that the other one ended: only the name, neither why nor when, to be able to report (story 3). */
export function EndedChats({
  ended,
  onReport,
}: {
  ended: EndedChat[];
  onReport: (person: Someone) => void;
}) {
  const { t } = useTranslation();
  if (ended.length === 0) return null;
  return (
    <View className="gap-3 pb-6">
      <Text variant="heading">{t('chat.ended.title')}</Text>
      <Text variant="muted">{t('chat.ended.body')}</Text>
      {ended.map((one) => (
        <View
          key={one.id}
          className="flex-row items-center gap-3 rounded-panel border border-glass-border bg-glass px-5 py-3"
        >
          <Text variant="strong" className="flex-1">
            {one.name}
          </Text>
          <RoundButton
            bare
            icon={Flag}
            label={t('nearby.report.action')}
            accessibilityLabel={t('chat.ended.who', { name: one.name })}
            onPress={() => onReport(one)}
          />
        </View>
      ))}
    </View>
  );
}
