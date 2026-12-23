import {
  type Chat,
  type EndedChat,
  getChats,
  getEndedChats,
  getMessages,
  markChatRead,
  sendMessage,
} from '@miradas/api-client';
import { uuid } from 'expo';
import { answered } from '@/features/api/answered';
import { authClient } from '@/features/auth/auth-client';
import { NearbyList } from '@/features/nearby/nearby-state';
import { answerTo, type ChatServer, Thread } from './chat-state';

type Answer<T> = { data?: T | undefined; response?: Response | undefined };

/** Undefined if the server did not answer. */
export async function ask<T>(run: (signal: AbortSignal) => Promise<Answer<T>>) {
  const answer = await answered(run);
  if (answer?.response?.status === 401) void authClient.signOut();
  return answer;
}

/** With whom one has looked at each other, and those that the other one ended less than 7 days ago. */
export const chats = new NearbyList<Chat>(async (after) => {
  const page = (await ask((signal) => getChats({ signal, ...(after ? { query: { after } } : {}) })))
    ?.data;
  return page ? { people: page.chats, next: page.next } : null;
});
export const endedChats = new NearbyList<EndedChat>(async () => {
  const all = (await ask((signal) => getEndedChats({ signal })))?.data;
  return all ? { people: all.chats } : null;
});

const serverOf = (id: string): ChatServer => ({
  async messages(query) {
    const answer = await ask((signal) => getMessages({ path: { id }, query, signal }));
    return answer?.response?.status === 404 ? 'gone' : (answer?.data ?? null);
  },
  async send(messageId, text) {
    const answer = await ask((signal) =>
      sendMessage({ path: { id, messageId }, body: { text }, signal }),
    );
    return answerTo(
      answer?.response?.status,
      answer?.data,
      answer?.response?.headers.get('retry-after'),
    );
  },
  async read(number) {
    const answer = await ask((signal) => markChatRead({ path: { id }, body: { number }, signal }));
    return answer?.response?.status === 204;
  },
});

const threads = new Map<string, Thread>();

/** Kept while the app is open, with what could not be sent. */
export function threadOf(id: string): Thread {
  const known = threads.get(id);
  if (known) return known;
  const thread = new Thread(serverOf(id), () => uuid.v4());
  threads.set(id, thread);
  return thread;
}

/** The next time it is asked for from the start: it may not be the same any more. */
export const forgetThread = (id: string) => void threads.delete(id);

export function forgetChats(): void {
  threads.clear();
  chats.clear();
  endedChats.clear();
}
