import type { Person } from '@miradas/api-client';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, View } from 'react-native';
import { RoundButton } from '@/ui/round-button';
import { Text } from '@/ui/text';
import { Carousel } from './carousel';
import type { From } from './person-card';

/** One person at a time: with a finger, or with the two buttons, which also say who comes. */
export function Pager({
  people,
  index,
  go,
  from,
}: {
  people: Person[];
  index: number;
  go: (to: number) => void;
  from: From;
}) {
  const { t } = useTranslation();
  if (!people[index]) return null;
  const move = (to: number) => {
    go(to);
    const other = people[to];
    if (other) {
      AccessibilityInfo.announceForAccessibility(
        t('nearby.person', { name: other.name, age: other.age }),
      );
    }
  };
  return (
    <>
      <Carousel people={people} index={index} onIndex={move} from={from} />
      {people.length > 1 && (
        <View className="flex-row items-center justify-center gap-6">
          <RoundButton
            bare
            icon={ChevronLeft}
            label={t('nearby.previous')}
            disabled={index === 0}
            accessibilityState={{ disabled: index === 0 }}
            onPress={() => move(index - 1)}
          />
          <Text variant="strong">
            {t('nearby.place', { place: index + 1, total: people.length })}
          </Text>
          <RoundButton
            bare
            icon={ChevronRight}
            label={t('nearby.next')}
            disabled={index === people.length - 1}
            accessibilityState={{ disabled: index === people.length - 1 }}
            onPress={() => move(index + 1)}
          />
        </View>
      )}
    </>
  );
}

/** Follows the person being looked at when the list changes; if they leave it, whoever takes their place. */
export function useCurrent(people: Person[]) {
  const [current, setCurrent] = useState<{ id: string | undefined; index: number }>({
    id: undefined,
    index: 0,
  });
  const found = people.findIndex(({ id }) => id === current.id);
  const index = found >= 0 ? found : Math.max(0, Math.min(current.index, people.length - 1));
  const id = people[index]?.id;
  const latest = useRef(current);
  latest.current = current;
  useEffect(() => {
    if (id && (latest.current.id !== id || latest.current.index !== index)) {
      setCurrent({ id, index });
    }
  }, [id, index]);
  return { index, go: (to: number) => setCurrent({ id: people[to]?.id, index: to }) };
}
