import type { Person } from '@miradas/api-client';
import { Redirect, useRouter } from 'expo-router';
import { type ReactNode, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { ChatRow } from '@/features/chat/chat-row';
import { chats, endedChats } from '@/features/chat/chats';
import { EndedChats } from '@/features/chat/ended-chats';
import { nearby } from '@/features/nearby/nearby';
import type { NearbyList, NearbyState } from '@/features/nearby/nearby-state';
import { Pager, useCurrent } from '@/features/nearby/pager';
import { SafetyButtons } from '@/features/nearby/safety-buttons';
import { useActing } from '@/features/nearby/use-acting';
import { useSeen } from '@/features/notices/use-notices';
import { MeScreen } from '@/features/register/me-screen';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { GlassPanel } from '@/ui/glass-panel';
import { Radar } from '@/ui/radar';
import { Text } from '@/ui/text';
import { looks, received, refreshLists, sent, useLists } from './looks';
import { PersonRow } from './person-row';
import { ReceivedActions } from './received-actions';
import { Sections } from './sections';

/** «Miradas»: those to be answered, who has looked back and those sent (specs/004-miradas). */
export function LooksScreen() {
  return <MeScreen>{(me) => (me.complete ? <Lists /> : <Redirect href="/registro" />)}</MeScreen>;
}

function Lists() {
  useSeen('look');
  const { t } = useTranslation();
  const router = useRouter();
  const lists = useLists();
  const acting = useActing(({ id }) => {
    for (const list of [received, chats, sent, endedChats]) list.drop(id);
    void Promise.all([refreshLists(), looks.refresh(), nearby.refresh()]);
  });
  const waiting = lists.received.status === 'ready' ? lists.received.people : NOBODY;
  const { index, go } = useCurrent(waiting);
  const person = waiting[index];

  useEffect(() => {
    if (index >= waiting.length - 3) void received.more();
  }, [index, waiting]);

  if (acting.screen) return acting.screen;
  const act = { onBlock: acting.block, onReport: acting.report };
  // With nothing to answer, those to talk with are what one comes for.
  const talksFirst =
    lists.received.status === 'ready' &&
    !person &&
    lists.chats.status === 'ready' &&
    lists.chats.people.length > 0;
  // With nothing at all, one invitation instead of three sections that say so.
  const nothing =
    lists.received.status === 'ready' &&
    !person &&
    lists.chats.status === 'ready' &&
    lists.chats.people.length === 0 &&
    lists.sent.status === 'ready' &&
    lists.sent.people.length === 0;
  const talks = (
    <List title={t('looks.mutual.title')} state={lists.chats} list={chats}>
      {(people) => (
        <>
          {people.length === 0 && <Text variant="muted">{t('looks.mutual.empty')}</Text>}
          {people.map((chat) => (
            <ChatRow key={chat.id} chat={chat} {...act} />
          ))}
        </>
      )}
    </List>
  );
  return (
    <FormScreen bare title={t('looks.title')} footer={<Sections current="looks" />}>
      {talksFirst && talks}
      <List
        title={nothing ? undefined : t('looks.received.title')}
        state={lists.received}
        list={received}
      >
        {nothing && (
          <>
            <GlassPanel className="gap-3 p-5">
              <Radar />
              <Text variant="heading" className="text-center">
                {t('looks.nothing.title')}
              </Text>
              <Text className="text-center">{t('looks.nothing.body')}</Text>
            </GlassPanel>
            <Button label={t('looks.nothing.go')} onPress={() => router.dismissTo('/cerca')} />
          </>
        )}
        {talksFirst && <Text variant="muted">{t('looks.received.empty')}</Text>}
        {!person && !talksFirst && !nothing && (
          <GlassPanel className="gap-1 p-5">
            <Radar />
            <Text className="text-center">{t('looks.received.empty')}</Text>
          </GlassPanel>
        )}
        {person && <Pager people={waiting} index={index} go={go} from="looks/received" />}
        <ReceivedActions person={person} />
        {person && (
          <View className="flex-row justify-center">
            <SafetyButtons person={person} who outer="flex-1" {...act} />
          </View>
        )}
      </List>
      {!talksFirst && !nothing && talks}
      {!nothing && (
        <List title={t('looks.sentTo.title')} state={lists.sent} list={sent}>
          {(people) => (
            <>
              {people.length === 0 && <Text variant="muted">{t('looks.sentTo.empty')}</Text>}
              {people.map((who) => (
                <PersonRow
                  key={who.id}
                  person={who}
                  from="looks/sent"
                  status={t('looks.sentTo.status')}
                  {...act}
                />
              ))}
            </>
          )}
        </List>
      )}
      {lists.ended.status === 'ready' && (
        <EndedChats ended={lists.ended.people} onReport={(person) => acting.report(person, true)} />
      )}
    </FormScreen>
  );
}

function List<T extends { id: string }>({
  title,
  state,
  list,
  children,
}: {
  title: string | undefined;
  state: NearbyState<T>;
  list: NearbyList<T>;
  children: ReactNode | ((people: T[]) => ReactNode);
}) {
  const { t } = useTranslation();
  const rows = typeof children === 'function';
  return (
    <View className="gap-3 pb-6">
      {title && <Text variant="heading">{title}</Text>}
      {state.status === 'loading' && (
        <Text accessibilityLiveRegion="polite">{t('looks.loading')}</Text>
      )}
      {state.status === 'error' && (
        <>
          <Text accessibilityLiveRegion="polite">{t('looks.error')}</Text>
          <Button
            kind="secondary"
            label={t('serverStatus.down.retry')}
            onPress={() => {
              list.clear();
              void list.refresh();
            }}
          />
        </>
      )}
      {state.status === 'ready' && (rows ? children(state.people) : children)}
      {rows && state.status === 'ready' && state.next && (
        <Button kind="secondary" label={t('looks.more')} onPress={() => void list.more()} />
      )}
    </View>
  );
}

const NOBODY: Person[] = [];
