import type { Person } from '@miradas/api-client';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { PrivatePhoto } from '@/features/photo/private-photo';
import { Text } from '@/ui/text';

export type From = 'nearby' | 'looks/received' | 'looks/sent' | 'looks/mutual';

/** What the title, the menu and the «Ocultarme» bar take: the name stays in sight above them on a short phone. */
const AROUND = 375;
const SHORTEST = 240;
const MARGINS = 48;

/** A photo, a name and an age, and nothing else of them (FR-006). `near`: only then is the photo asked for. `from`: the list they are in. */
export function PersonCard({ person, near, from }: { person: Person; near: boolean; from: From }) {
  const { t } = useTranslation();
  const { id, name, age } = person;
  const { width, height } = useWindowDimensions();
  const tallest = Math.max(SHORTEST, height - AROUND);
  return (
    <View
      // 4:5, or wider. Not a maximum height, which would make it narrower than the screen.
      style={{ aspectRatio: Math.max(4 / 5, (width - MARGINS) / tallest) }}
      className="w-full items-center justify-center overflow-hidden rounded-photo border border-glass-border bg-glass"
    >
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
