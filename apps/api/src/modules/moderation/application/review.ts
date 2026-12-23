import { MEASURES, type MeasureKind, RULES, type Rule } from '../domain/measures';
import { byUrgency, dueAt } from '../domain/reports';
import type { CaseFile, Cases, Decision, DecisionResult, OpenCase } from './ports';

const NOTE_LENGTH = 500;
const MOST_REPORTS = 500;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

type Photos = { get(key: string): Promise<Buffer | null> };
type Form = { reports: string; kind: string; rule: string; note: string };

/** Reading the reports, the most serious first, and deciding on them (story 1). */
export class Review {
  constructor(
    private readonly cases: Cases,
    private readonly photos: Photos,
    private readonly clock: () => Date,
  ) {}

  async list(moderator: string): Promise<(OpenCase & { dueAt: Date; late: boolean })[]> {
    const now = this.clock();
    return (await this.cases.open(moderator)).sort(byUrgency).map((one) => {
      const due = dueAt(one);
      return { ...one, dueAt: due, late: due < now };
    });
  }

  async read(moderator: string, id: string): Promise<CaseFile | null> {
    return UUID.test(id) ? this.cases.read(moderator, id) : null;
  }

  async photo(moderator: string, id: string): Promise<Buffer | null> {
    const key = UUID.test(id) ? await this.cases.photoKey(moderator, id) : null;
    return key ? this.photos.get(key) : null;
  }

  async decide(moderator: string, form: Form): Promise<DecisionResult | 'INCOMPLETE'> {
    const decision = parse(form);
    return decision ? this.cases.decide(moderator, decision, this.clock()) : 'INCOMPLETE';
  }
}

/** A measure always carries the rule and what the person is going to read. */
function parse({ reports: list, kind, rule, note }: Form): Decision | null {
  const reports = [...new Set(list.split(','))];
  if (reports.length > MOST_REPORTS || !reports.every((id) => UUID.test(id))) return null;
  if (kind === 'dismiss') return { reports, measure: null };
  const known =
    MEASURES.includes(kind as MeasureKind) && RULES.includes(rule as Rule) && note.length > 0;
  if (!known || note.length > NOTE_LENGTH) return null;
  return { reports, measure: { kind: kind as MeasureKind, rule: rule as Rule, note } };
}
