/** The latest answer of the server about something, for whoever listens. Nothing of it is written in the phone. */
export class Latest<T> {
  state: T | undefined;
  private readonly listeners = new Set<() => void>();
  /** Grows with each change, so that an answer asked for before it is not used. */
  private version = 0;

  /** Gives null if it could not be read. */
  constructor(private readonly read: () => Promise<T | null>) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  async refresh(): Promise<void> {
    this.version += 1;
    const { version } = this;
    const value = await this.read();
    if (value && version === this.version) this.set(value);
  }

  clear(): void {
    this.version += 1;
    this.set(undefined);
  }

  private set(value: T | undefined) {
    if (JSON.stringify(value) === JSON.stringify(this.state)) return;
    this.state = value;
    this.tell();
  }

  tell(): void {
    for (const listener of this.listeners) listener();
  }
}
