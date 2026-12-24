import { type MutualPerson, seeMutualLook } from '@miradas/api-client';
import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { answered } from '@/features/api/answered';
import { mayHaveTalked } from '@/features/chat/chat-state';
import { chats } from '@/features/chat/chats';
import { nearby } from '@/features/nearby/nearby';
import { SafetyButtons } from '@/features/nearby/safety-buttons';
import { useActing } from '@/features/nearby/use-acting';
import { useSeen } from '@/features/notices/use-notices';
import { PrivatePhoto } from '@/features/photo/private-photo';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { MeetingPhotos } from '@/ui/meeting-photos';
import { looks, meeting, refreshLists } from './looks';

/** Both have looked at each other (spec 004), or had marked each other and met again (006). It opens by itself, once. */
export function MutualScreen() {
  // Taken once: another one can be waiting for its turn.
  const [person] = useState(() => meeting.person);
  return person ? <Both person={person} /> : <Redirect href="/miradas" />;
}

const known = () => (chats.state.status === 'ready' ? chats.state.people : undefined);

function Both({ person }: { person: MutualPerson }) {
  useSeen('mutual', 'again');
  const { t } = useTranslation();
  const router = useRouter();
  const [gone, setGone] = useState(false);
  const acting = useActing(() => setGone(true));
  const { id, name } = person;

  useEffect(() => {
    meeting.opened.add(id);
    // If the server cannot be told, it is new again the next time the app opens, and nothing else.
    void answered((signal) => seeMutualLook({ path: { id }, signal })).then(() =>
      Promise.all([looks.refresh(), refreshLists(), nearby.refresh()]),
    );
  }, [id]);

  // Once blocked, or reported and read: back to where it opened.
  const leave = gone && !acting.screen;
  useEffect(() => {
    if (leave) router.back();
  }, [leave, router]);

  if (acting.screen) return acting.screen;
  if (gone) return null;
  const photo = 'aspect-square w-full rounded-photo';
  return (
    <FormScreen
      title={t(person.again ? 'looks.mutual.again.title' : 'looks.mutual.title')}
      body={t(person.again ? 'looks.mutual.again.body' : 'looks.mutual.body', { name })}
    >
      <MeetingPhotos
        left={
          <PrivatePhoto
            path="/me/photo?v=0"
            label={t('photo.own')}
            unseen={t('nearby.unseen')}
            className={photo}
          />
        }
        right={
          <PrivatePhoto
            path={`/looks/mutual/${id}/photo`}
            label={t('nearby.photo', { name })}
            unseen={t('nearby.unseen')}
            className={photo}
          />
        }
      />
      <Button label={t('chat.write')} onPress={() => router.replace(`/miradas/${id}`)} />
      <Button kind="quiet" label={t('looks.mutual.go')} onPress={() => router.back()} />
      <View className="flex-row justify-center">
        <SafetyButtons
          person={person}
          who
          outer="flex-1"
          onBlock={acting.block}
          onReport={(who) => acting.report(who, mayHaveTalked(known(), id))}
        />
      </View>
    </FormScreen>
  );
}
