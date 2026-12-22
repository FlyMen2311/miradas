import type { Person } from '@miradas/api-client';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { From } from '@/features/nearby/person-card';
import { PrivatePhoto } from '@/features/photo/private-photo';
import { Button } from '@/ui/button';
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
  onBlock: (person: Person) => void;
  onReport: (person: Person) => void;
}) {
  const { t } = useTranslation();
  const { id, name, age } = person;
  return (
    <View className="gap-3 border-t border-glass-border pt-3">
      <View className="flex-row items-center gap-3">
        <View className="h-20 w-20 overflow-hidden rounded-button border border-glass-border bg-glass">
          <PrivatePhoto
            path={`/${from}/${id}/photo`}
            label={t('nearby.photo', { name })}
            unseen=""
            className="h-full w-full"
          />
        </View>
        <View className="flex-1">
          <Text className="font-medium">{t('nearby.person', { name, age })}</Text>
          <Text variant="muted">{status}</Text>
        </View>
      </View>
      <View className="flex-row flex-wrap gap-3">
        <Button
          kind="secondary"
          label={t('nearby.block.action')}
          accessibilityLabel={t('looks.blockWho', { name })}
          onPress={() => onBlock(person)}
        />
        <Button
          kind="secondary"
          label={t('nearby.report.action')}
          accessibilityLabel={t('looks.reportWho', { name })}
          onPress={() => onReport(person)}
        />
      </View>
    </View>
  );
}
