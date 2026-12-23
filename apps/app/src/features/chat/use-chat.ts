import { type Chat, getChat } from '@miradas/api-client';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { live } from '@/features/live/use-live';
import { looks } from '@/features/looks/looks';
import { ask, chats, threadOf } from './chats';

/** If the notice of a message is lost, it comes with this. */
const EVERY_MS = 8_000;

const listed = (id: string) =>
  chats.state.status === 'ready' ? chats.state.people.find((chat) => chat.id === id) : undefined;

/** A chat and who it is with, brought up to date and marked as read while it is in front. */
export function useChat(id: string) {
  const [thread] = useState(() => threadOf(id));
  const state = useSyncExternalStore(thread.subscribe, () => thread.state);
  const [chat, setChat] = useState<Chat | undefined>(() => listed(id));
  const [failed, setFailed] = useState(false);
  const active = useIsActive();
  const focused = useIsFocused();

  const load = useCallback(async () => {
    setFailed(false);
    const [answer] = await Promise.all([
      ask((signal) => getChat({ path: { id }, signal })),
      thread.refresh(),
    ]);
    if (answer?.data) setChat(answer.data);
    else if (answer?.response?.status === 404) thread.end();
    else setFailed(true);
  }, [id, thread]);

  // Again on coming back: what is needed to block or report lasts some hours.
  useEffect(() => {
    if (active) void load();
  }, [active, load]);

  useFocusEffect(
    useCallback(() => {
      if (!active) return;
      const refresh = () => void thread.refresh();
      refresh();
      const timer = setInterval(refresh, EVERY_MS);
      const silence = live.listen((which) => {
        if (which === undefined || which === id) refresh();
      });
      return () => {
        clearInterval(timer);
        silence();
      };
    }, [active, id, thread]),
  );

  // Once who it is with is known: the first time that it is opened is said by the same answer.
  const seen = active && focused && chat !== undefined;
  // biome-ignore lint/correctness/useExhaustiveDependencies: other messages are other messages to read.
  useEffect(() => {
    if (!seen) return;
    void thread.markRead().then((told) => {
      if (told) void Promise.all([looks.refresh(), chats.refresh()]);
    });
  }, [seen, thread, state.messages, state.status]);

  const lost = state.status === 'error' || (failed && !chat);
  return { thread, state, chat, lost, load };
}

function useIsActive(): boolean {
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (now) => setActive(now === 'active'));
    return () => subscription.remove();
  }, []);
  return active;
}
