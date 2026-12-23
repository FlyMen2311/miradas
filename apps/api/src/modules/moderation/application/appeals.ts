import type { AppealFile, AppealResult, Appeals, WaitingAppeal } from './ports';

const TEXT_LENGTH = 1000;
const ANSWER_DAYS = 7;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Asking for a measure to be looked at again, once, and answering it: always a person (FR-015). */
export class Appealing {
  constructor(
    private readonly appeals: Appeals,
    private readonly clock: () => Date,
  ) {}

  async make(userId: string, measure: string, body: unknown): Promise<AppealResult | 'INVALID'> {
    const given = (body as { text?: unknown } | undefined)?.text;
    const text = typeof given === 'string' ? given.trim() : '';
    if (text.length === 0 || text.length > TEXT_LENGTH) return 'INVALID';
    if (!UUID.test(measure)) return 'NOT_FOUND';
    return this.appeals.make(userId, measure, text, this.clock());
  }

  /** The oldest first, with when they have to be answered by. */
  async waiting(moderator: string): Promise<(WaitingAppeal & { dueAt: Date; late: boolean })[]> {
    const now = this.clock();
    return (await this.appeals.waiting(moderator)).map((one) => {
      const dueAt = new Date(one.createdAt.getTime() + ANSWER_DAYS * 86_400_000);
      return { ...one, dueAt, late: dueAt < now };
    });
  }

  async read(moderator: string, measure: string): Promise<AppealFile | null> {
    return UUID.test(measure) ? this.appeals.read(moderator, measure) : null;
  }

  async answer(
    moderator: string,
    measure: string,
    { verdict, text }: { verdict: string; text: string },
  ): Promise<'done' | 'INCOMPLETE' | 'ALREADY_DECIDED'> {
    const known = verdict === 'accept' || verdict === 'reject';
    if (!known || text.length === 0 || text.length > TEXT_LENGTH) return 'INCOMPLETE';
    if (!UUID.test(measure)) return 'ALREADY_DECIDED';
    const answer = { accepted: verdict === 'accept', text };
    const first = await this.appeals.answer(moderator, measure, answer, this.clock());
    return first ? 'done' : 'ALREADY_DECIDED';
  }
}
