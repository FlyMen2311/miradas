import type { Measure, Standing } from '@miradas/api-client';
import { describe, expect, it } from 'vitest';
import { appealOf, countdown, type Later, noticeOf } from './standing-state';

const good: Standing = {
  state: 'good',
  measures: [],
  reportAnswers: { acted: 0, dismissed: 0 },
  rulesVersion: 1,
  rulesAccepted: true,
  moderates: false,
};
const measure = (kind: Measure['kind'], more: Partial<Measure> = {}): Measure => ({
  id: kind,
  kind,
  rule: 'harassment',
  note: '',
  automatic: false,
  createdAt: '2026-12-23T10:00:00.000Z',
  seen: false,
  appeal: 'possible',
  ...more,
});
const notice = (standing: Partial<Standing>, ...later: Later[]) =>
  noticeOf({ ...good, ...standing }, new Set(later));
const expiresAt = '2027-01-06T10:00:00.000Z';

describe('what moderation has to tell', () => {
  it('is nothing for most people', () => expect(notice({})).toBeNull());

  it('is the suspension before anything else, with the measure in force', () => {
    const week = measure('week', { seen: true });
    expect(
      notice({
        state: 'suspended',
        rulesAccepted: false,
        measures: [measure('warning'), week, measure('forever', { id: 'old' })],
      }),
    ).toEqual({ kind: 'suspended', measure: week });
    expect(notice({ state: 'suspended' })).toEqual({ kind: 'suspended' });
  });

  it('is never put off while suspended or without the rules of today', () => {
    expect(notice({ state: 'suspended' }, 'age', 'hidden')?.kind).toBe('suspended');
    expect(notice({ rulesAccepted: false, rulesVersion: 2 }, 'age', 'hidden')).toEqual({
      kind: 'rules',
      version: 2,
    });
  });

  it('is being out of sight once each time the app is opened, and then the rest', () => {
    expect(notice({ state: 'hidden' })).toEqual({ kind: 'hidden', sent: false });
    expect(notice({ state: 'hidden' }, 'hidden')).toBeNull();
    expect(notice({ state: 'hidden', measures: [measure('warning')] }, 'hidden')?.kind).toBe(
      'measure',
    );
  });

  it('is proving the age, until it is sent', () => {
    const asked = { state: 'hidden', ageCheck: { state: 'asked', expiresAt } } as const;
    const measures = [measure('age_check')];
    expect(notice({ ...asked, measures })).toEqual({ kind: 'age', until: expiresAt });
    expect(notice({ ...asked, measures }, 'age')).toBeNull();
    const sent = { state: 'hidden', ageCheck: { state: 'sent', expiresAt } } as const;
    // Having put off the first does not hide that it has arrived.
    expect(notice({ ...sent, measures }, 'age')).toEqual({ kind: 'hidden', sent: true });
  });

  it('is each measure until it is read, and again when its appeal is answered', () => {
    const read = measure('warning', { seen: true });
    expect(notice({ measures: [read] })).toBeNull();
    const photo = measure('photo_removed');
    expect(notice({ measures: [read, photo] })).toEqual({ kind: 'measure', measure: photo });
    expect(notice({ measures: [measure('age_check')] })).toBeNull();
    expect(notice({ measures: [measure('age_check', { appeal: 'rejected' })] })?.kind).toBe(
      'measure',
    );
  });

  it('is at last what came of the own reports', () => {
    expect(notice({ reportAnswers: { acted: 1, dismissed: 2 } })).toEqual({
      kind: 'answers',
      acted: 1,
      dismissed: 2,
    });
  });
});

describe('an appeal', () => {
  it('has something written, up to 1000 letters', () => {
    expect(appealOf('  \n ')).toBeNull();
    expect(appealOf(' No fui yo ')).toBe('No fui yo');
    expect(appealOf('a'.repeat(1001))).toBeNull();
  });
});

describe('a code', () => {
  it('counts down and ends', () => {
    const now = Date.parse('2026-12-23T10:00:00.000Z');
    expect(countdown('2026-12-23T10:02:00.000Z', now)).toBe('2:00');
    expect(countdown('2026-12-23T10:01:04.200Z', now)).toBe('1:05');
    expect(countdown('2026-12-23T10:00:00.000Z', now)).toBeNull();
  });
});
