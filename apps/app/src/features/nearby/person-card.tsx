import type { Person } from '@miradas/api-client';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { PrivatePhoto } from '@/features/photo/private-photo';
import { Text } from '@/ui/text';

/** A photo, a name and an age, and nothing else of them (FR-006). `near`: only then is the photo asked for. */
export function PersonCard({ person, near }: { person: Person; near: boolean }) {
  const { t } = useTranslation();
  const { id, name, age } = person;
  return (
    <View className="gap-3">
      <View className="aspect-square w-full items-center justify-center overflow-hidden rounded-photo border border-glass-border bg-glass">
        {near && (
          <PrivatePhoto
            path={`/nearby/${id}/photo`}
            label={t('nearby.photo', { name })}
            unseen={t('nearby.unseen')}
            className="h-full w-full"
          />
        )}
      </View>
      <Text variant="title">{t('nearby.person', { name, age })}</Text>
    </View>
  );
}
