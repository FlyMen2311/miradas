import type { Person } from '@miradas/api-client';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { From } from '@/features/nearby/person-card';
import { SafetyButtons, type Someone } from '@/features/nearby/safety-buttons';
import { PrivatePhoto } from '@/features/photo/private-photo';
import { Text } from '@/ui/text';

/** Someone in a list of «Miradas», with blocking and reporting one tap away (FR-011). */
export function PersonRow({
  person,
  from,
  status,
  onBlock,
  onReport,
}: {
  person: Person;
  from: From;
  status: string;
  onBlock: (person: Someone) => void;
  onReport: (person: Someone) => void;
}) {
  const { t } = useTranslation();
  const { id, name, age } = person;
  return (
    // Glass without the blur of a panel: there can be many, and each would blur by itself.
    <View className="flex-row flex-wrap items-center gap-3 rounded-panel border border-glass-border bg-glass p-3">
      <View className="h-16 w-16 overflow-hidden rounded-full border-2 border-glass-border bg-glass">
        <PrivatePhoto
          path={`/${from}/${id}/photo`}
          label={t('nearby.photo', { name })}
          unseen=""
          className="h-full w-full"
        />
      </View>
      <View className="min-w-24 flex-1">
        <Text variant="strong">{t('nearby.person', { name, age })}</Text>
        <Text variant="caption">{status}</Text>
      </View>
      <SafetyButtons person={person} who bare onBlock={onBlock} onReport={onReport} />
    </View>
  );
}
