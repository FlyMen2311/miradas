import type { Me, NearbyPerson } from '@miradas/api-client';
import { Redirect, useRouter } from 'expo-router';
import Eye from 'lucide-react-native/icons/eye';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { refreshLists } from '@/features/looks/looks';
import { Sections } from '@/features/looks/sections';
import { SendLookScreen } from '@/features/looks/send-look-screen';
import { MarkScreen } from '@/features/marks/mark-screen';
import { useSeen } from '@/features/notices/use-notices';
import { PhotoNote } from '@/features/photo/photo-note';
import { MeScreen } from '@/features/register/me-screen';
import { BecomeVisibleButton } from '@/features/visibility/become-visible-button';
import { useVisibility } from '@/features/visibility/use-visibility';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { GlassPanel } from '@/ui/glass-panel';
import { Radar } from '@/ui/radar';
import { Text } from '@/ui/text';
import { nearby, useNearby } from './nearby';
import { Pager, useCurrent } from './pager';
import { PersonActions } from './person-actions';
import { UndoRemoval } from './undo-removal';
import { useActing } from './use-acting';

/** Where someone whose account is complete lands: with whom they have met in the last 24 hours (story 3). */
export function NearbyScreen() {
  return (
    <MeScreen>
      {(me, { replace }) =>
        me.complete ? <People me={me} onMe={replace} /> : <Redirect href="/registro" />
      }
    </MeScreen>
  );
}

function People({ me, onMe }: { me: Me; onMe: (me: Me) => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const state = useNearby();
  useSeen('coincidence');
  const visible = useVisibility().status === 'visible';
  const acting = useActing((person) => {
    nearby.drop(person.id);
    void refreshLists();
  });
  // Kept apart from the list: they leave it if both have looked.
  const [looking, setLooking] = useState<NearbyPerson>();
  const stopLooking = useCallback(() => setLooking(undefined), []);
  const [marking, setMarking] = useState<NearbyPerson>();
  const stopMarking = useCallback(() => setMarking(undefined), []);
  const [removed, setRemoved] = useState<NearbyPerson>();
  const forget = useCallback(() => setRemoved(undefined), []);
  const people = state.status === 'ready' ? state.people : NOBODY;
  const { index, go } = useCurrent(people);
  const person = people[index];

  // A few before the end, so that nobody waits. Looked at again with each refresh, in case it could not be read.
  useEffect(() => {
    if (state.status === 'ready' && index >= state.people.length - 3) void nearby.more();
  }, [index, state]);

  if (acting.screen) return acting.screen;
  if (looking) {
    return (
      <SendLookScreen
        person={looking}
        onClose={stopLooking}
        onBlock={(person) => {
          stopLooking();
          acting.block(person);
        }}
        onReport={(person) => {
          stopLooking();
          acting.report(person);
        }}
      />
    );
  }
  if (marking) return <MarkScreen person={marking} me={me} onMe={onMe} onClose={stopMarking} />;

  return (
    <FormScreen
      bare
      title={t('nearby.title')}
      footer={
        <>
          {removed && <UndoRemoval key={removed.id} person={removed} onClose={forget} />}
          <Sections current="nearby" />
        </>
      }
    >
      <PhotoNote photo={me.newPhoto} onChange={() => router.push('/perfil')} />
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
        <GlassPanel className="gap-3 p-5">
          <Radar searching={visible} />
          <Text variant="heading" className="text-center">
            {t('nearby.empty.title')}
          </Text>
          <Text className="text-center">
            {t(visible ? 'nearby.empty.visible' : 'nearby.empty.hidden')}
          </Text>
        </GlassPanel>
      )}
      {person && <Pager people={people} index={index} go={go} from="nearby" />}
      {person?.looked && <Text variant="strong">{t('looks.looked')}</Text>}
      {person && !person.looked && (
        <Button
          icon={Eye}
          label={t('looks.look')}
          accessibilityLabel={t('looks.lookAt', { name: person.name })}
          onPress={() => setLooking(person)}
        />
      )}
      <PersonActions
        person={person}
        onRemoved={setRemoved}
        onMark={setMarking}
        onBlock={acting.block}
        onReport={acting.report}
      />
      <BecomeVisibleButton quiet={person !== undefined && !person.looked} />
      <Button
        kind="quiet"
        label={t('nearby.disappear.action')}
        onPress={() => router.push('/cerca/desaparecer')}
      />
    </FormScreen>
  );
}

const NOBODY: NearbyPerson[] = [];
