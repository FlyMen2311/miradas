import type { Chat, Message } from '@miradas/api-client';

export const MAX_TEXT = 1000;

/** Why a message has not left: it stays, to try again (story 1). */
export type Failure = 'offline' | 'too many' | 'unanswered' | 'refused';
export type Pending = { id: string; text: string; failure?: Failure; wait?: number };

export type SendAnswer =
  | { message: Message }
  | { failure: Failure; wait?: number }
  /** The chat has ended. */
  | 'gone';

/** Null if it could not be read. */
export type PageAnswer = { messages: Message[]; more: boolean } | 'gone' | null;

export interface ChatServer {
  messages(which: { before?: number; after?: number }): Promise<PageAnswer>;
  send(id: string, text: string): Promise<SendAnswer>;
  read(number: number): Promise<boolean>;
}

export type ThreadState = {
  status: 'loading' | 'error' | 'ready' | 'gone';
  messages: Message[];
  pending: Pending[];
  /** There are older ones. */
  more: boolean;
};

const EMPTY: ThreadState = { status: 'loading', messages: [], pending: [], more: false };

/** A text as it is sent. What a paste can bring and nobody writes, control characters, is taken out. */
export const cleaned = (text: string) =>
  text
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, ' ')
    .replace(/[^\P{Cc}\n]/gu, '')
    .trim();

export const lengthOf = (text: string) => [...cleaned(text)].length;

/** An emoji or a letter, and not only what cannot be seen. */
export const canSend = (text: string) =>
  /[^\p{Cf}\s]/u.test(cleaned(text)) && lengthOf(text) <= MAX_TEXT;

/**
 * One chat, in memory only: an unsent text is private and is not written in the phone (research D3). It outlives the
 * screen, so that leaving it loses nothing.
 */
export class Thread {
  state: ThreadState = EMPTY;
  /** What is being written. */
  draft = '';
  private readonly listeners = new Set<() => void>();
  /** Up to here, nothing is missing. */
  private known = 0;
  private read = -1;
  private refreshing: Promise<void> | undefined;
  private again = false;
  private sending = false;
  private olderAsked = false;

  constructor(
    private readonly server: ChatServer,
    private readonly newId: () => string,
  ) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Brings what is new. Asked for while it is under way, it is done once more when it ends. */
  refresh(): Promise<void> {
    if (this.refreshing) {
      this.again = true;
      return this.refreshing;
    }
    this.refreshing = (async () => {
      do {
        this.again = false;
        await this.bringNew();
      } while (this.again && this.state.status !== 'gone');
      this.refreshing = undefined;
    })();
    return this.refreshing;
  }

  async older(): Promise<void> {
    const [first] = this.state.messages;
    if (this.olderAsked || !this.state.more || !first) return;
    this.olderAsked = true;
    const page = await this.server.messages({ before: first.number });
    this.olderAsked = false;
    if (page === 'gone') return this.end();
    if (page) this.set({ messages: joined(page.messages, this.state.messages), more: page.more });
  }

  send(text: string): void {
    this.set({ pending: [...this.state.pending, { id: this.newId(), text: cleaned(text) }] });
    void this.sendAll();
  }

  /** With the same identifier: if it had arrived, it is not repeated. */
  retry(id: string): void {
    this.change(id, ({ id: same, text }) => ({ id: same, text }));
    void this.sendAll();
  }

  discard(id: string): void {
    this.set({ pending: this.state.pending.filter((one) => one.id !== id) });
  }

  /** Tells the server how far it has been read; false if there was nothing to tell or it could not be told. */
  async markRead(): Promise<boolean> {
    if (this.state.status !== 'ready') return false;
    const last = this.known;
    if (last <= this.read) return false;
    const before = this.read;
    this.read = last;
    if (await this.server.read(last)) return true;
    this.read = before;
    return false;
  }

  end(): void {
    this.draft = '';
    this.set({ ...EMPTY, status: 'gone' });
  }

  private async bringNew(): Promise<void> {
    if (this.state.status === 'gone') return;
    const first = this.state.status !== 'ready';
    for (;;) {
      const page = await this.server.messages(first ? {} : { after: this.known });
      if (this.state.status === ('gone' as ThreadState['status'])) return;
      if (page === 'gone') return this.end();
      if (!page) {
        if (first) this.set({ status: 'error' });
        return;
      }
      this.known = Math.max(this.known, page.messages.at(-1)?.number ?? 0);
      this.keep(page.messages, first ? { status: 'ready', more: page.more } : {});
      if (first || !page.more) return;
    }
  }

  /** One after another, so that they arrive in the order in which they were written. */
  private async sendAll(): Promise<void> {
    if (this.sending) return;
    this.sending = true;
    for (let next = this.waiting(); next; next = this.waiting()) {
      const { id, text } = next;
      const answer = await this.server.send(id, text);
      if (answer === 'gone') this.end();
      else if ('message' in answer) this.arrived(answer.message);
      else this.change(id, () => ({ id, text, ...answer }));
    }
    this.sending = false;
  }

  private waiting = () => this.state.pending.find(({ failure }) => !failure);

  private arrived(message: Message): void {
    if (this.state.status !== 'ready') {
      // The first page, still to come, brings it.
      this.discard(message.id);
      return;
    }
    // Something of the other one came in between: it is asked for.
    if (message.number > this.known + 1) void this.refresh();
    else this.known = Math.max(this.known, message.number);
    this.keep([message], {});
  }

  private keep(messages: Message[], more: Partial<ThreadState>): void {
    const ids = new Set(messages.map(({ id }) => id));
    const pending = this.state.pending.filter(({ id }) => !ids.has(id));
    const nothing = messages.length === 0 && pending.length === this.state.pending.length;
    if (nothing && Object.keys(more).length === 0) return;
    this.set({ ...more, messages: joined(this.state.messages, messages), pending });
  }

  private change(id: string, to: (pending: Pending) => Pending): void {
    this.set({ pending: this.state.pending.map((one) => (one.id === id ? to(one) : one)) });
  }

  private set(state: Partial<ThreadState>): void {
    this.state = { ...this.state, ...state };
    for (const listener of this.listeners) listener();
  }
}

function joined(some: Message[], others: Message[]): Message[] {
  const all = new Map([...some, ...others].map((message) => [message.number, message]));
  return [...all.values()].sort((a, b) => a.number - b.number);
}

/** What the server says to a message that was sent. */
export function answerTo(
  status: number | undefined,
  message: Message | undefined,
  retryAfter: string | null | undefined,
): SendAnswer {
  if (message) return { message };
  if (status === 404) return 'gone';
  if (status === 403) return { failure: 'refused' };
  if (status === 409) return { failure: 'unanswered' };
  if (status !== 429) return { failure: 'offline' };
  const wait = Number(retryAfter);
  return { failure: 'too many', wait: wait > 0 ? wait : 60 };
}

/** Whether a report could take messages with it, which is said before. If it is not known, it is said. */
export const mayHaveTalked = (chats: Chat[] | undefined, id: string) =>
  chats?.find((chat) => chat.id === id)?.last !== undefined ||
  !chats?.some((chat) => chat.id === id);

export type Item =
  | { kind: 'message'; key: string; message: Message }
  | { kind: 'pending'; key: string; pending: Pending }
  | { kind: 'day'; key: string; at: Date };

/** What the screen shows, the latest first, with a line for each day of the phone's own calendar (FR-006). */
export function itemsOf({ messages, pending }: ThreadState): Item[] {
  const items: Item[] = [];
  let day = '';
  for (const message of messages) {
    const at = new Date(message.sentAt);
    if (at.toDateString() !== day) {
      day = at.toDateString();
      items.push({ kind: 'day', key: day, at });
    }
    items.push({ kind: 'message', key: message.id, message });
  }
  for (const one of pending) items.push({ kind: 'pending', key: one.id, pending: one });
  return items.reverse();
}

const DAY_MS = 24 * 60 * 60_000;

export function dayOf(at: Date, now: Date): 'today' | 'yesterday' | 'before' {
  if (at.toDateString() === now.toDateString()) return 'today';
  // From noon, so that a day of 23 or 25 hours does not matter.
  const noon = new Date(now).setHours(12, 0, 0, 0);
  return at.toDateString() === new Date(noon - DAY_MS).toDateString() ? 'yesterday' : 'before';
}
