import { MOVING, type Pace, pace } from './interval';
import { type Fix, follow, NOWHERE } from './leaving';

export type Minutes = 30 | 60 | 120;
/** `pending`: hidden by hand in this phone, and the server does not know yet. */
export type Ended = 'time' | 'left' | 'interrupted' | 'pending';
export type State =
  | { status: 'unknown' }
  /** `untold`: the server still has to be asked to hide, whether or not there is something to read. */
  | { status: 'hidden'; ended?: Ended; untold?: true }
  | { status: 'visible'; until: number };

export type ServerVisibility = { id: string; until: number } | null;
/** All that is written in the phone: which visibility was its own, to recognise it. Never a position. */
export type Kept = { id: string; until: number; ended?: Ended };

export type StartAnswer = { id: string } | 'offline' | 'incomplete' | 'refused';

export interface Ports {
  server: {
    start(minutes: Minutes): Promise<StartAnswer>;
    /** Null if it could not be asked. */
    read(): Promise<{ current: ServerVisibility } | null>;
    hide(): Promise<boolean>;
    send(id: string, fix: Fix, simulated: boolean): Promise<'sent' | 'ended' | 'lost'>;
  };
  locations: {
    /** `until`: the system has to end it then, even if no position comes. */
    start(onFix: (fix: Fix, simulated: boolean) => void, until: number): Promise<void>;
    every(ms: number): Promise<void>;
    stop(): Promise<void>;
  };
  memory: { read(): Promise<Kept | null>; write(kept: Kept | null): Promise<void> };
  now(): number;
}

/** For the turn of a request whose answer never came: the server may have started it. */
const UNKNOWN_ID = '';

/** iPhones give a position every second, so most are skipped; one that comes slightly early is not. */
const EARLY_MS = 2_000;

type Turn = {
  id: string;
  until: number;
  travelling: boolean;
  place: typeof NOWHERE;
  pace: Pace;
  sentAt: number;
};

/** This phone's side of being visible. The turn that is sending lives only in memory. On Android it stays there
 * while the notification does, also with the app closed; if the system kills the app, the turn ends (research D15). */
export class Visibility {
  state: State = { status: 'unknown' };
  private turn: Turn | null = null;
  private readonly listeners = new Set<() => void>();
  /** Grows with every change of mind, so that an answer that arrives late does not undo it. */
  private version = 0;
  /** The system's own dialogs send the app away and back while it starts: that must not undo it. */
  private starting = false;
  /** What the server has that did not start here. */
  private elsewhere: Kept | null = null;
  /** The last request to hide: a new turn waits for it, so that it cannot be the one that is hidden. */
  private telling: Promise<unknown> = Promise.resolve();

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
  ): Promise<'started' | 'offline' | 'incomplete' | 'refused' | 'location'> {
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
    await this.telling;
    const answer = await server.start(minutes);
    // By this phone's clock, which may not be the server's: what matters is how long is left.
    const until = now() + minutes * 60_000;
    if (answer === 'offline') {
      await this.undoStart(until);
      return answer;
    }
    if (answer === 'incomplete' || answer === 'refused') return answer;
    this.elsewhere = null;
    const turn: Turn = {
      id: answer.id,
      until,
      travelling,
      place: NOWHERE,
      pace: MOVING,
      sentAt: 0,
    };
    this.turn = turn;
    await memory.write({ id: turn.id, until });
    try {
      await locations.start((fix, simulated) => void this.receive(turn, fix, simulated), until);
    } catch {
      await this.hide();
      return 'location' as const;
    }
    this.show({ status: 'visible', until });
    return 'started' as const;
  }

  /** The screen says that it did not start; if the server did start it, it is hidden as soon as it answers. */
  private async undoStart(until: number): Promise<void> {
    const { version } = this;
    this.elsewhere = null;
    this.show({ status: 'hidden', untold: true });
    await this.ports.memory.write({ id: UNKNOWN_ID, until, ended: 'pending' });
    void this.tell().then((told) => {
      if (told && version === this.version) this.close(null);
    });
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
      if (kept && !kept.ended && now() < kept.until) this.pending();
      return;
    }
    const { current } = answer;
    const own = current?.id === kept?.id || kept?.id === UNKNOWN_ID;
    if (current && !own) {
      this.elsewhere = current;
      this.show({ status: 'visible', until: current.until });
      return;
    }
    if (current && !(await this.tell())) {
      if (version === this.version && !isUntold(this.state)) this.pending();
      return;
    }
    if (version !== this.version) return;
    // Hidden by hand without a connection: the server knows by now, and there is nothing to explain.
    if (kept?.ended === 'pending') return this.close(null);
    if (!kept) return this.show({ status: 'hidden' });
    this.close(kept.ended ?? (now() >= kept.until ? 'time' : 'interrupted'), kept);
  }

  /** The reason has been read. If the server does not know yet, it is still told later. */
  async dismiss(): Promise<void> {
    if (!isUntold(this.state)) return this.close(null);
    this.show({ status: 'hidden', untold: true });
    const kept = await this.ports.memory.read();
    if (kept && isUntold(this.state)) await this.ports.memory.write({ ...kept, ended: 'pending' });
  }

  /** The session is over: the server has been told by who closed it. */
  async forget(): Promise<void> {
    this.version += 1;
    this.elsewhere = null;
    await this.stopSending();
    await this.ports.memory.write(null);
    this.show({ status: 'unknown' });
  }

  private async receive(turn: Turn, fix: Fix, simulated: boolean): Promise<void> {
    if (this.turn !== turn) return;
    const now = this.ports.now();
    if (now >= turn.until) return void (await this.end('time'));
    const { every } = turn.pace;
    turn.pace = pace(turn.pace, fix, now);
    if (turn.pace.every !== every) void this.ports.locations.every(turn.pace.every);
    if (now - turn.sentAt < turn.pace.every - EARLY_MS) return;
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
    const own = this.turn ?? this.elsewhere;
    this.elsewhere = null;
    this.show({ status: 'hidden', ...(reason ? { ended: reason } : {}) });
    await this.stopSending();
    const kept = own ? { id: own.id, until: own.until } : await this.ports.memory.read();
    // Written before asking: without an answer, the app closed or not, the server is told later.
    if (kept) await this.ports.memory.write({ ...kept, ended: reason ?? 'pending' });
    const told = await this.tell();
    if (version !== this.version) return told;
    if (!told && !reason) this.pending();
    if (!told && reason) this.show({ status: 'hidden', ended: reason, untold: true });
    if (told && !reason) this.close(null);
    return told;
  }

  private tell(): Promise<boolean> {
    const told = this.ports.server.hide();
    this.telling = told;
    return told;
  }

  private pending(): void {
    this.show({ status: 'hidden', ended: 'pending', untold: true });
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

export const isUntold = (state: State): boolean =>
  state.status === 'hidden' && state.untold === true;

export const minutesLeft = (until: number, now: number): number =>
  Math.max(0, Math.ceil((until - now) / 60_000));
