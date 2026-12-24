import type { Person } from '@miradas/api-client';
import Sparkles from 'lucide-react-native/icons/sparkles';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { PrivatePhoto } from '@/features/photo/private-photo';
import { Icon } from '@/ui/icon';
import { Scrim } from '@/ui/scrim';
import { Text } from '@/ui/text';

/** `marked`: only in «Cerca», and only by whoever looks at it. */
export type Shown = Person & { marked?: boolean };
export type From = 'nearby' | 'looks/received' | 'looks/sent' | 'looks/mutual';

/** What the title, the button, the actions with their names and the menu take: all of it in sight without scrolling. */
const AROUND = 425;
const SHORTEST = 240;
const MARGINS = 48;

/** A photo, a name and an age, and nothing else of them (FR-006). `near`: only then is the photo asked for. `from`: the list they are in. */
export function PersonCard({ person, near, from }: { person: Shown; near: boolean; from: From }) {
  const { t } = useTranslation();
  const { id, name, age, marked } = person;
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
      <Scrim>
        <Text variant="name">{t('nearby.person', { name, age })}</Text>
        {marked && (
          <View className="flex-row items-center gap-2">
            <Icon of={Sparkles} size={16} colour="--color-on-photo" />
            <Text variant="note" className="flex-1">
              {t('marks.marked')}
            </Text>
          </View>
        )}
      </Scrim>
    </View>
  );
}
