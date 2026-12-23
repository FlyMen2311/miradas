import type { Person } from '@miradas/api-client';

/** Anyone in a list, by the identifier that the list gives them. */
type Listed = { id: string };

export type Page<T extends Listed = Person> = { people: T[]; next?: string | undefined };
export type NearbyState<T extends Listed = Person> =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; people: T[]; next?: string };

/** The people of «Cerca», or of a list of «Miradas», as the server last gave them. Nothing of it is written in the phone. */
export class NearbyList<T extends Listed = Person> {
  state: NearbyState<T> = { status: 'loading' };
  private readonly listeners = new Set<() => void>();
  /** Grows with each change, so that an answer asked for before it is not used. */
  private version = 0;
  private adding = false;

  /** Gives null if it could not be read. */
  constructor(private readonly read: (after?: string) => Promise<Page<T> | null>) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Reads again as many as are shown. */
  async refresh(): Promise<void> {
    this.version += 1;
    const { version } = this;
    const wanted = this.state.status === 'ready' ? this.state.people.length : 0;
    let page = await this.read();
    const people = page?.people ?? [];
    while (page?.next && people.length < wanted && version === this.version) {
      page = await this.read(page.next);
      people.push(...(page?.people ?? []));
    }
    if (version !== this.version) return;
    if (page) this.show(people, page.next);
    // What is already shown stays: a failed refresh does not take it down.
    else if (this.state.status !== 'ready') this.set({ status: 'error' });
  }

  async more(): Promise<void> {
    if (this.adding || this.state.status !== 'ready' || !this.state.next) return;
    this.adding = true;
    const { version, state } = this;
    const page = await this.read(state.next);
    this.adding = false;
    if (page && version === this.version) this.show([...state.people, ...page.people], page.next);
  }

  /** Taken out, blocked or reported. */
  drop(id: string): void {
    this.version += 1;
    if (this.state.status !== 'ready') return;
    this.show(
      this.state.people.filter((person) => person.id !== id),
      this.state.next,
    );
  }

  clear(): void {
    this.version += 1;
    this.set({ status: 'loading' });
  }

  private show(people: T[], next?: string) {
    this.set({ status: 'ready', people, ...(next ? { next } : {}) });
  }

  private set(state: NearbyState<T>) {
    this.state = state;
    for (const listener of this.listeners) listener();
  }
}
