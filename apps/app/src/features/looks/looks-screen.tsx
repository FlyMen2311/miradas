import type { Person } from '@miradas/api-client';
import { Redirect } from 'expo-router';
import { type ReactNode, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { nearby } from '@/features/nearby/nearby';
import type { NearbyList, NearbyState } from '@/features/nearby/nearby-state';
import { Pager, useCurrent } from '@/features/nearby/pager';
import { useActing } from '@/features/nearby/use-acting';
import { MeScreen } from '@/features/register/me-screen';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';
import { looks, mutual, received, refreshLists, sent, useLists } from './looks';
import { PersonRow } from './person-row';
import { ReceivedActions } from './received-actions';
import { Sections } from './sections';

/** «Miradas»: those to be answered, who has looked back and those sent (specs/004-miradas). */
export function LooksScreen() {
  return <MeScreen>{(me) => (me.complete ? <Lists /> : <Redirect href="/registro" />)}</MeScreen>;
}

function Lists() {
  const { t } = useTranslation();
  const lists = useLists();
  const acting = useActing(({ id }) => {
    for (const list of [received, mutual, sent]) list.drop(id);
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
  return (
    <FormScreen title={t('looks.title')} footer={<Sections current="looks" />}>
      <List title={t('looks.received.title')} state={lists.received} list={received}>
        {!person && <Text>{t('looks.received.empty')}</Text>}
        {person && <Pager people={waiting} index={index} go={go} from="looks/received" />}
        <ReceivedActions person={person} />
        {person && (
          <>
            <Button
              kind="secondary"
              label={t('nearby.block.action')}
              accessibilityLabel={t('looks.blockWho', { name: person.name })}
              onPress={() => acting.block(person)}
            />
            <Button
              kind="secondary"
              label={t('nearby.report.action')}
              accessibilityLabel={t('looks.reportWho', { name: person.name })}
              onPress={() => acting.report(person)}
            />
          </>
        )}
      </List>
      <List title={t('looks.mutual.title')} state={lists.mutual} list={mutual}>
        {(people) => (
          <>
            <Text variant="muted">
              {t(people.length ? 'looks.mutual.talk' : 'looks.mutual.empty')}
            </Text>
            {people.map((who) => (
              <PersonRow
                key={who.id}
                person={who}
                from="looks/mutual"
                status={t('looks.mutual.title')}
                {...act}
              />
            ))}
          </>
        )}
      </List>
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
    </FormScreen>
  );
}

function List<T extends Person>({
  title,
  state,
  list,
  children,
}: {
  title: string;
  state: NearbyState<T>;
  list: NearbyList<T>;
  children: ReactNode | ((people: T[]) => ReactNode);
}) {
  const { t } = useTranslation();
  const rows = typeof children === 'function';
  return (
    <View className="gap-3 pb-6">
      <Text accessibilityRole="header" className="font-medium">
        {title}
      </Text>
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
