import { type AppealState, appealState } from '../domain/appeal';
import type { Rule } from '../domain/measures';
import { RULES_VERSION } from '../domain/rules-version';
import type { OwnMeasure, OwnStanding, StandingStore } from './ports';

export type ToldMeasure = Omit<OwnMeasure, 'appeal'> & { appeal: AppealState; answer?: string };

export type Told = Pick<OwnStanding, 'reportAnswers' | 'moderates'> & {
  state: 'good' | 'hidden' | 'suspended';
  rule?: Rule;
  until?: Date;
  ageCheck?: NonNullable<OwnStanding['ageCheck']>;
  measures: ToldMeasure[];
  rulesVersion: number;
  rulesAccepted: boolean;
};

/** What a person is told about their own account: the rule and the measure, never who, when or where (FR-008). */
export class SeeStanding {
  constructor(
    private readonly store: StandingStore,
    private readonly clock: () => Date,
  ) {}

  async read(userId: string): Promise<Told> {
    const now = this.clock();
    const { restriction, ageCheck, measures, rulesVersion, ...rest } = await this.store.read(
      userId,
      now,
    );
    return {
      ...rest,
      state: restriction?.kind ?? 'good',
      ...(restriction ? { rule: restriction.why } : {}),
      ...(restriction?.until ? { until: restriction.until } : {}),
      ...(ageCheck ? { ageCheck } : {}),
      measures: measures
        .map(({ appeal, ...measure }) => ({
          ...measure,
          appeal: appealState(measure.createdAt, appeal, now),
          ...(appeal?.answer ? { answer: appeal.answer } : {}),
        }))
        .filter(({ seen, appeal }) => !seen || appeal !== 'too_late'),
      rulesVersion: RULES_VERSION,
      rulesAccepted: rulesVersion === RULES_VERSION,
    };
  }

  /** False if there is a newer version to read. */
  async acceptRules(userId: string, version: unknown): Promise<boolean> {
    if (version !== RULES_VERSION) return false;
    await this.store.acceptRules(userId, version, this.clock());
    return true;
  }

  seeReportAnswers(userId: string): Promise<void> {
    return this.store.seeReportAnswers(userId);
  }

  seeMeasure(userId: string, id: string): Promise<boolean> {
    return this.store.seeMeasure(userId, id, this.clock());
  }
}
