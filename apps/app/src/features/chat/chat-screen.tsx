import type { Chat } from '@miradas/api-client';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import UserRoundX from 'lucide-react-native/icons/user-round-x';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView as NativeSafeAreaView } from 'react-native-safe-area-context';
import { withUniwind } from 'uniwind';
import { looks, refreshLists } from '@/features/looks/looks';
import { nearby } from '@/features/nearby/nearby';
import { SafetyButtons } from '@/features/nearby/safety-buttons';
import { useActing } from '@/features/nearby/use-acting';
import { useSeen } from '@/features/notices/use-notices';
import { PrivatePhoto } from '@/features/photo/private-photo';
import { BarBackground } from '@/ui/bar-background';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { GlassScreen } from '@/ui/glass-panel';
import { RoundButton } from '@/ui/round-button';
import { Text } from '@/ui/text';
import { Bubble } from './bubble';
import { type Item, itemsOf, type Thread, type ThreadState } from './chat-state';
import { forgetThread } from './chats';
import { Composer } from './composer';
import { EndChatScreen } from './end-chat-screen';
import { SafetyNote } from './safety-note';
import { useChat } from './use-chat';

const SafeAreaView = withUniwind(NativeSafeAreaView);

/** The chat of two who have looked at each other (specs/005-chat-contactos). */
export function ChatScreen() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  // Another chat is another screen: nothing of the one before stays.
  return <OneChat key={id} id={id} fromNotice={from === 'notice'} />;
}

function OneChat({ id, fromNotice }: { id: string; fromNotice: boolean }) {
  useSeen(`message:${id}`);
  const { t } = useTranslation();
  const router = useRouter();
  const { thread, state, chat, lost, load } = useChat(id);
  const [left, setLeft] = useState(false);
  const [ending, setEnding] = useState(false);
  const opened = chat !== undefined;
  const typing = useKeyboard();
  const acting = useActing(() => setLeft(true));

  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/miradas');
  };
  // Ended by this person: nothing to explain, once the report has been read.
  const over = left && !acting.screen;
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, on ending.
  useEffect(() => {
    if (!over) return;
    forgetThread(id);
    void Promise.all([refreshLists(), looks.refresh(), nearby.refresh()]);
    leave();
  }, [over]);

  if (acting.screen) return acting.screen;
  if (left) return null;
  // Ended since the notice was sent: the list, without saying what has happened (spec 008).
  if (state.status === 'gone' && fromNotice && !opened) return <Redirect href="/miradas" />;
  if (state.status === 'gone') {
    return (
      <FormScreen title={t('chat.gone.title')}>
        <Button
          label={t('chat.gone.action')}
          onPress={() => {
            forgetThread(id);
            router.dismissTo('/miradas');
          }}
        />
      </FormScreen>
    );
  }
  if (ending && chat) {
    return (
      <EndChatScreen
        chat={chat}
        onClose={() => setEnding(false)}
        onEnded={() => {
          AccessibilityInfo.announceForAccessibility(t('chat.end.done'));
          setLeft(true);
        }}
      />
    );
  }
  if (lost) {
    return (
      <FormScreen title={t('serverStatus.down.title')} body={t('chat.error')}>
        <Button label={t('serverStatus.down.retry')} onPress={() => void load()} />
        <Button kind="secondary" label={t('chat.back')} onPress={leave} />
      </FormScreen>
    );
  }
  if (!chat || state.status === 'loading') {
    return (
      <FormScreen title={t('looks.title')}>
        <Text accessibilityLiveRegion="polite">{t('chat.loading')}</Text>
      </FormScreen>
    );
  }
  return (
    <GlassScreen>
      {/* From the very top, so that it measures the keyboard well. */}
      <KeyboardAvoidingView className="flex-1" behavior="padding">
        <SafeAreaView
          className="flex-1"
          // The keyboard already leaves room for the bar of the system.
          edges={typing ? ['top', 'left', 'right'] : ['top', 'left', 'right', 'bottom']}
        >
          <Header
            chat={chat}
            onBack={leave}
            onBlock={() => acting.block(chat)}
            onReport={() => acting.report(chat, state.messages.length > 0)}
            onEnd={() => setEnding(true)}
          />
          <Messages
            chat={chat}
            thread={thread}
            state={state}
            onReport={() => acting.report(chat, true)}
          />
          <Composer thread={thread} />
        </SafeAreaView>
      </KeyboardAvoidingView>
    </GlassScreen>
  );
}

function useKeyboard(): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const subscriptions = [
      Keyboard.addListener('keyboardDidShow', () => setShown(true)),
      Keyboard.addListener('keyboardDidHide', () => setShown(false)),
    ];
    return () => {
      for (const subscription of subscriptions) subscription.remove();
    };
  }, []);
  return shown;
}

function Header({
  chat,
  onBack,
  onBlock,
  onReport,
  onEnd,
}: {
  chat: Chat;
  onBack: () => void;
  onBlock: () => void;
  onReport: () => void;
  onEnd: () => void;
}) {
  const { t } = useTranslation();
  const { fontScale } = useWindowDimensions();
  const { id, name, age } = chat;
  return (
    <View className="flex-row flex-wrap items-center gap-1 border-b border-glass-border px-2 py-1">
      <BarBackground side="top" />
      <RoundButton bare icon={ArrowLeft} label={t('chat.back')} onPress={onBack} />
      <View className="h-10 w-10 overflow-hidden rounded-full border-2 border-glass-border bg-glass">
        <PrivatePhoto
          path={`/looks/mutual/${id}/photo`}
          label={t('nearby.photo', { name })}
          unseen=""
          className="h-full w-full"
        />
      </View>
      {/* With large letters it keeps its room, and the buttons go below. */}
      <Text
        accessibilityRole="header"
        variant="strong"
        className="flex-1 px-1"
        style={{ minWidth: 80 * fontScale }}
      >
        {t('nearby.person', { name, age })}
      </Text>
      <View className="flex-row">
        <SafetyButtons person={chat} who bare onBlock={onBlock} onReport={onReport} />
        <RoundButton
          bare
          icon={UserRoundX}
          label={t('chat.end.action')}
          accessibilityLabel={t('chat.end.who', { name })}
          onPress={onEnd}
        />
      </View>
    </View>
  );
}

function Messages({
  chat,
  thread,
  state,
  onReport,
}: {
  chat: Chat;
  thread: Thread;
  state: ThreadState;
  onReport: () => void;
}) {
  const { t } = useTranslation();
  const { name } = chat;
  const items = useMemo(() => itemsOf(state), [state]);
  // As it was when it was opened: reading it says that it has been.
  const [note, setNote] = useState(!chat.opened);
  const [upTo] = useState(state.messages.at(-1)?.number ?? 0);
  // Those that have already been shown and said.
  const announced = useRef(upTo);
  useEffect(() => {
    for (const { mine, number, text, covered } of state.messages) {
      if (number <= announced.current) continue;
      announced.current = number;
      const said = covered ? t('chat.covered.text') : text;
      if (!mine) AccessibilityInfo.announceForAccessibility(`${name}: ${said}`);
    }
  }, [state.messages, name, t]);

  const arriving = (item: Item) =>
    item.kind === 'pending' || (item.kind === 'message' && item.message.number > announced.current);
  return (
    <FlatList
      inverted
      className="flex-1"
      contentContainerClassName="px-4 py-3"
      data={items}
      keyExtractor={(item) => item.key}
      keyboardShouldPersistTaps="handled"
      onEndReached={() => void thread.older()}
      onEndReachedThreshold={0.5}
      // The list is upside down: this is under the last message, where it is seen on opening.
      ListHeaderComponent={
        <View className={note ? 'pt-3' : ''}>
          {note && <SafetyNote onRead={() => setNote(false)} />}
        </View>
      }
      ListEmptyComponent={
        // The list turns this box over, as it does with the rest.
        <View>
          <Text variant="muted" className="px-4 py-8 text-center">
            {t('chat.empty', { name })}
          </Text>
        </View>
      }
      renderItem={({ item }) => (
        <Bubble
          item={item}
          name={name}
          arriving={arriving(item)}
          onRetry={(id) => thread.retry(id)}
          onDiscard={(id) => thread.discard(id)}
          onReport={onReport}
        />
      )}
    />
  );
}
