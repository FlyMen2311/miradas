import { type Fix, follow, NOWHERE } from './leaving';

export type Minutes = 30 | 60 | 120;
/** `pending`: hidden in this phone, and the server still has to be told. */
export type Ended = 'time' | 'left' | 'interrupted' | 'pending';
export type State =
  | { status: 'unknown' }
  | { status: 'hidden'; ended?: Ended }
  | { status: 'visible'; until: number };

export type ServerVisibility = { id: string; until: number } | null;
/** All that is written in the phone: which visibility was its own, to recognise it. Never a position. */
export type Kept = { id: string; until: number; ended?: Ended };

export type StartAnswer = { id: string } | 'offline' | 'incomplete';

export interface Ports {
  server: {
    start(minutes: Minutes): Promise<StartAnswer>;
    /** Null if it could not be asked. */
    read(): Promise<{ current: ServerVisibility } | null>;
    hide(): Promise<boolean>;
    send(id: string, fix: Fix, simulated: boolean): Promise<'sent' | 'ended' | 'lost'>;
  };
  locations: {
    start(onFix: (fix: Fix, simulated: boolean) => void): Promise<void>;
    stop(): Promise<void>;
  };
  memory: { read(): Promise<Kept | null>; write(kept: Kept | null): Promise<void> };
  now(): number;
}

/** iPhones give a position every second. A little under 30 s, so that one that comes slightly early is not skipped. */
const BETWEEN_MS = 28_000;

type Turn = {
  id: string;
  until: number;
  travelling: boolean;
  place: typeof NOWHERE;
  sentAt: number;
};

/** This phone's side of being visible. The turn that is sending lives only in memory: if the app dies, it ends. */
export class Visibility {
  state: State = { status: 'unknown' };
  private turn: Turn | null = null;
  private readonly listeners = new Set<() => void>();
  /** Grows with every change of mind, so that an answer that arrives late does not undo it. */
  private version = 0;
  /** The system's own dialogs send the app away and back while it starts: that must not undo it. */
  private starting = false;

  constructor(private readonly ports: Ports) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  async start(
    minutes: Minutes,
    travelling: boolean,
  ): Promise<'started' | 'offline' | 'incomplete' | 'location'> {
    this.starting = true;
    try {
      return await this.begin(minutes, travelling);
    } finally {
      this.starting = false;
    }
  }

  private async begin(minutes: Minutes, travelling: boolean) {
    const { server, locations, memory, now } = this.ports;
    this.version += 1;
    await this.stopSending();
    const answer = await server.start(minutes);
    if (typeof answer === 'string') return answer;
    // By this phone's clock, which may not be the server's: what matters is how long is left.
    const until = now() + minutes * 60_000;
    const turn: Turn = { id: answer.id, until, travelling, place: NOWHERE, sentAt: 0 };
    this.turn = turn;
    await memory.write({ id: turn.id, until });
    try {
      await locations.start((fix, simulated) => void this.receive(turn, fix, simulated));
    } catch {
      await this.hide();
      return 'location' as const;
    }
    this.show({ status: 'visible', until });
    return 'started' as const;
  }

  /** Stops sending at once, with or without a connection, and says whether the server knows. */
  hide(): Promise<boolean> {
    return this.end();
  }

  /** On opening the app or coming back to it. */
  async refresh(): Promise<void> {
    if (this.starting) return;
    const { server, memory, now } = this.ports;
    if (this.turn) {
      if (now() >= this.turn.until) await this.end('time');
      return;
    }
    const { version } = this;
    // A task that outlived the app's memory has nobody to report to.
    await this.stopSending();
    const kept = await memory.read();
    const answer = await server.read();
    if (version !== this.version || this.starting) return;
    if (!answer) {
      if (kept && !kept.ended && now() < kept.until)
        this.show({ status: 'hidden', ended: 'pending' });
      return;
    }
    const { current } = answer;
    if (current && current.id !== kept?.id) {
      this.show({ status: 'visible', until: current.until });
      return;
    }
    if (current && !(await server.hide())) {
      if (version === this.version) this.show({ status: 'hidden', ended: 'pending' });
      return;
    }
    if (version !== this.version) return;
    // Hidden by hand without a connection: the server knows by now, and there is nothing to explain.
    if (kept?.ended === 'pending') return this.close(null);
    if (!kept) return this.show({ status: 'hidden' });
    this.close(kept.ended ?? (now() >= kept.until ? 'time' : 'interrupted'), kept);
  }

  /** The reason has been read. */
  dismiss(): void {
    this.close(null);
  }

  /** The session is over: the server has been told by who closed it. */
  async forget(): Promise<void> {
    this.version += 1;
    await this.stopSending();
    await this.ports.memory.write(null);
    this.show({ status: 'unknown' });
  }

  private async receive(turn: Turn, fix: Fix, simulated: boolean): Promise<void> {
    if (this.turn !== turn) return;
    const now = this.ports.now();
    if (now >= turn.until) return void (await this.end('time'));
    if (now - turn.sentAt < BETWEEN_MS) return;
    turn.sentAt = now;
    const { place, left } = follow(turn.place, fix);
    turn.place = place;
    if (left && !turn.travelling) return void (await this.end('left'));
    const answer = await this.ports.server.send(turn.id, fix, simulated);
    // One that is lost is not sent again: the next one will say where the phone is then.
    if (answer === 'ended' && this.turn === turn) await this.end('interrupted');
  }

  private async end(reason?: Ended): Promise<boolean> {
    this.version += 1;
    const { version } = this;
    const own = this.turn;
    const kept = own ? { id: own.id, until: own.until } : await this.ports.memory.read();
    this.show({ status: 'hidden', ...(reason ? { ended: reason } : {}) });
    await this.stopSending();
    // Written before asking: without an answer, the app closed or not, the server is told later.
    if (kept) await this.ports.memory.write({ ...kept, ended: reason ?? 'pending' });
    const told = await this.ports.server.hide();
    if (version !== this.version) return told;
    if (!told && !reason) this.show({ status: 'hidden', ended: 'pending' });
    if (told && !reason) this.close(null);
    return told;
  }

  private close(ended: Ended | null, kept?: Kept): void {
    this.show(ended ? { status: 'hidden', ended } : { status: 'hidden' });
    void this.ports.memory.write(ended && kept ? { ...kept, ended } : null);
  }

  private async stopSending(): Promise<void> {
    this.turn = null;
    await this.ports.locations.stop();
  }

  private show(state: State): void {
    this.state = state;
    for (const listener of this.listeners) listener();
  }
}

export const minutesLeft = (until: number, now: number): number =>
  Math.max(0, Math.ceil((until - now) / 60_000));
