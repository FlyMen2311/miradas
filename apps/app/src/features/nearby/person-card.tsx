import type { Person } from '@miradas/api-client';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { PrivatePhoto } from '@/features/photo/private-photo';
import { Text } from '@/ui/text';

export type From = 'nearby' | 'looks/received' | 'looks/sent' | 'looks/mutual';

/** A photo, a name and an age, and nothing else of them (FR-006). `near`: only then is the photo asked for. `from`: the list they are in. */
export function PersonCard({ person, near, from }: { person: Person; near: boolean; from: From }) {
  const { t } = useTranslation();
  const { id, name, age } = person;
  return (
    <View className="aspect-[4/5] w-full items-center justify-center overflow-hidden rounded-photo border border-glass-border bg-glass">
      {near && (
        <PrivatePhoto
          path={`/${from}/${id}/photo`}
          label={t('nearby.photo', { name })}
          unseen={t('nearby.unseen')}
          className="h-full w-full"
        />
      )}
      <View className="absolute bottom-3 left-3 right-3 rounded-button border border-glass-border bg-glass-photo px-4 py-3">
        <Text variant="heading">{t('nearby.person', { name, age })}</Text>
      </View>
    </View>
  );
}
