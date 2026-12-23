import type { Looks } from '@miradas/api-client';

/** What the menu shows and how many looks are left. Nothing of it is written in the phone. */
export class LooksCounts {
  state: Looks | undefined;
  private readonly listeners = new Set<() => void>();
  /** Grows with each change, so that an answer asked for before it is not used. */
  private version = 0;

  /** Gives null if it could not be read. */
  constructor(private readonly read: () => Promise<Looks | null>) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  async refresh(): Promise<void> {
    this.version += 1;
    const { version } = this;
    const counts = await this.read();
    if (counts && version === this.version) this.set(counts);
  }

  clear(): void {
    this.version += 1;
    this.set(undefined);
  }

  private set(counts: Looks | undefined) {
    if (JSON.stringify(counts) === JSON.stringify(this.state)) return;
    this.state = counts;
    for (const listener of this.listeners) listener();
  }
}

export const totalNew = (counts: Looks | undefined) =>
  counts ? counts.received + counts.mutual + counts.unreadChats : 0;

export type Sent = 'sent' | 'none left' | 'gone' | 'failed';

export function sentAs(status: number | undefined): Sent {
  if (status === 204) return 'sent';
  if (status === 429) return 'none left';
  return status === 404 ? 'gone' : 'failed';
}
