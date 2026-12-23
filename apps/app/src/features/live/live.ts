/** What is used of a WebSocket. */
export type Socket = {
  onopen: (() => void) | null;
  onmessage: ((event: { data?: unknown }) => void) | null;
  onclose: ((event: { code?: number }) => void) | null;
  close(): void;
};

/** The server's: the session is no longer valid, or this person has too many phones connected. */
const FOR_GOOD = new Set([4401, 4429]);
const FIRST_MS = 1_000;
const LONGEST_MS = 30_000;

/**
 * Waits for news while the app is in front (research D2). It only says that there is something, and in which chat if it
 * knows: whoever listens asks the API. If it is lost nothing is: the numbers are asked for anyway.
 */
export class Live {
  private socket: Socket | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private wait = FIRST_MS;
  private on = false;
  /** Grows with each connection, so that one that was late is not used. */
  private attempt = 0;
  private readonly listeners = new Set<(chat?: string) => void>();

  constructor(private readonly connect: () => Promise<Socket>) {}

  listen = (listener: (chat?: string) => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  start(): void {
    if (this.on) return;
    this.on = true;
    this.wait = FIRST_MS;
    void this.open();
  }

  stop(): void {
    this.on = false;
    clearTimeout(this.timer);
    const { socket } = this;
    this.socket = undefined;
    socket?.close();
  }

  private async open(): Promise<void> {
    this.attempt += 1;
    const { attempt } = this;
    const socket = await this.connect();
    // Meanwhile the app stopped being in front.
    if (!this.on || attempt !== this.attempt) return socket.close();
    this.socket = socket;
    const current = () => this.on && this.socket === socket;
    socket.onopen = () => {
      if (!current()) return;
      this.wait = FIRST_MS;
      // Something may have come while it was not connected.
      this.tell();
    };
    socket.onmessage = ({ data }) => {
      const notice = current() ? noticeIn(data) : null;
      if (notice) this.tell(notice.chat);
    };
    socket.onclose = ({ code }) => {
      if (!current()) return;
      this.socket = undefined;
      // Until the app is in front again.
      if (code !== undefined && FOR_GOOD.has(code)) return;
      this.timer = setTimeout(() => void this.open(), this.wait);
      this.wait = Math.min(this.wait * 2, LONGEST_MS);
    };
  }

  private tell(chat?: string): void {
    for (const listener of this.listeners) listener(chat);
  }
}

function noticeIn(data: unknown): { chat?: string } | null {
  try {
    const notice: unknown = JSON.parse(String(data));
    if (notice === null || typeof notice !== 'object') return null;
    const { type, chat } = notice as { type?: unknown; chat?: unknown };
    if (type !== 'changed') return null;
    return typeof chat === 'string' ? { chat } : {};
  } catch {
    return null;
  }
}
