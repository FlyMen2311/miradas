import type { Person } from '@miradas/api-client';
import { Redirect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, View } from 'react-native';
import { MeScreen } from '@/features/register/me-screen';
import { BecomeVisibleButton } from '@/features/visibility/become-visible-button';
import { useVisibility } from '@/features/visibility/use-visibility';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';
import { BlockScreen } from './block-screen';
import { Carousel } from './carousel';
import { nearby, useNearby } from './nearby';
import { PersonActions } from './person-actions';
import { ReportScreen } from './report-screen';

/** Where someone whose account is complete lands: with whom they have met in the last 24 hours (story 3). */
export function NearbyScreen() {
  return <MeScreen>{(me) => (me.complete ? <People /> : <Redirect href="/registro" />)}</MeScreen>;
}

type Acting = { what: 'block' | 'report'; person: Person } | null;

function People() {
  const { t } = useTranslation();
  const router = useRouter();
  const state = useNearby();
  const visible = useVisibility().status === 'visible';
  // Kept apart from the list: they may leave it while they are being reported.
  const [acting, setActing] = useState<Acting>(null);
  const close = useCallback(() => setActing(null), []);
  const people = state.status === 'ready' ? state.people : NOBODY;
  const { index, go } = useCurrent(people);
  const person = people[index];

  // A few before the end, so that nobody waits. Looked at again with each refresh, in case it could not be read.
  useEffect(() => {
    if (state.status === 'ready' && index >= state.people.length - 3) void nearby.more();
  }, [index, state]);

  if (acting?.what === 'block') {
    return (
      <BlockScreen
        person={acting.person}
        onClose={close}
        onBlocked={() => {
          nearby.drop(acting.person.id);
          AccessibilityInfo.announceForAccessibility(t('nearby.block.done'));
          close();
        }}
      />
    );
  }
  if (acting?.what === 'report') {
    return (
      <ReportScreen
        person={acting.person}
        onClose={close}
        onSent={() => nearby.drop(acting.person.id)}
      />
    );
  }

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
    <FormScreen title={t('nearby.title')}>
      {state.status === 'loading' && (
        <Text accessibilityLiveRegion="polite">{t('nearby.loading')}</Text>
      )}
      {state.status === 'error' && (
        <>
          <Text accessibilityLiveRegion="polite">{t('nearby.error')}</Text>
          <Button
            label={t('serverStatus.down.retry')}
            onPress={() => {
              nearby.clear();
              void nearby.refresh();
            }}
          />
        </>
      )}
      {state.status === 'ready' && !person && (
        <>
          <Text className="font-medium">{t('nearby.empty.title')}</Text>
          <Text>{t(visible ? 'nearby.empty.visible' : 'nearby.empty.hidden')}</Text>
        </>
      )}
      {person && <Carousel people={people} index={index} onIndex={move} />}
      {people.length > 1 && (
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Button
              kind="secondary"
              label={t('nearby.previous')}
              disabled={index === 0}
              accessibilityState={{ disabled: index === 0 }}
              onPress={() => move(index - 1)}
            />
          </View>
          <View className="flex-1">
            <Button
              kind="secondary"
              label={t('nearby.next')}
              disabled={index === people.length - 1}
              accessibilityState={{ disabled: index === people.length - 1 }}
              onPress={() => move(index + 1)}
            />
          </View>
        </View>
      )}
      <PersonActions
        person={person}
        onBlock={(who) => setActing({ what: 'block', person: who })}
        onReport={(who) => setActing({ what: 'report', person: who })}
      />
      <BecomeVisibleButton />
      <Button kind="secondary" label={t('profile.open')} onPress={() => router.push('/perfil')} />
      <Button
        kind="secondary"
        label={t('nearby.disappear.action')}
        onPress={() => router.push('/cerca/desaparecer')}
      />
    </FormScreen>
  );
}

const NOBODY: Person[] = [];

/** Follows the person being looked at when the list changes; if they leave it, whoever takes their place. */
function useCurrent(people: Person[]) {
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
