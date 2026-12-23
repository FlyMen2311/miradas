import { type Notice, nextTry, pushOf, wants } from '../domain/notice';
import type { Next, NoticeStore, Phones, Senders, Taken } from './ports';

/** Whether it still can be told: yes, no longer, or not until then (spec 008, FR-005 to FR-007). */
export type Verdict = 'tell' | 'over' | Date;
export type Announced = (notice: Notice, now: Date) => Promise<Verdict>;

const AT_ONCE = 20;

/** Tells what is due, after making sure again that it still is so (research D3). */
export class SendDue {
  constructor(
    private readonly notices: NoticeStore,
    private readonly phones: Phones,
    private readonly senders: Senders,
    private readonly announced: Record<Notice['kind'], Announced>,
    private readonly clock: () => Date,
    private readonly failed: () => void,
  ) {}

  async execute(): Promise<void> {
    for (;;) {
      const taken = await this.notices.take(this.clock(), AT_ONCE);
      const byPerson = Map.groupBy(taken, ({ person }) => person);
      await Promise.all(
        [...byPerson.values()].map(async (own) => {
          // One after another: what is told of one may count for the next.
          for (const notice of own) await this.settle(notice);
        }),
      );
      if (taken.length < AT_ONCE) return;
    }
  }

  private async settle(notice: Taken): Promise<void> {
    let next: Next;
    try {
      next = await this.handle(notice);
    } catch {
      this.failed();
      next = { again: nextTry(notice.tries, this.clock()), failed: true };
    }
    await this.notices.settle(notice, next);
  }

  private async handle(notice: Taken): Promise<Next> {
    const { person, kind } = notice;
    const now = this.clock();
    const phones = (await this.phones.of(person, now)).filter(
      ({ platform }) => this.senders[platform],
    );
    if (phones.length === 0 || !wants(await this.notices.settings(person), kind)) return 'over';
    // Whoever is hidden or suspended only hears about their own account.
    if (kind !== 'account' && !(await this.notices.inGoodStanding(person))) return 'over';
    const verdict = await this.announced[kind](notice, now);
    if (verdict === 'over') return 'over';
    if (verdict !== 'tell') return { again: verdict, failed: false };
    const sent = await this.send(notice, phones);
    if (kind === 'coincidence') {
      if (sent === 'told') await this.notices.coincidencesTold(person, now);
      else await this.notices.coincidenceNotTold(person);
    }
    return sent;
  }

  /** It is told once any of their phones has it; it is tried again only if none has and some could. */
  private async send(notice: Taken, phones: Awaited<ReturnType<Phones['of']>>): Promise<Next> {
    const push = pushOf(notice);
    const outcomes = await Promise.all(
      phones.map(async ({ platform, token }) => {
        try {
          const outcome = await this.senders[platform]?.send(token, push);
          if (outcome === 'gone') await this.phones.forgetToken(token);
          return outcome;
        } catch {
          this.failed();
          return 'failed';
        }
      }),
    );
    if (outcomes.includes('sent')) return 'told';
    if (!outcomes.includes('failed')) return 'over';
    return { again: nextTry(notice.tries, this.clock()), failed: true };
  }
}
