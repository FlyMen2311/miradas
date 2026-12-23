import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NoticeTimer } from '../src/modules/moderation/adapters/notice-timer';
import { type Account, startMeetingApp } from './meeting-app';
import { startModerator } from './moderator';

describe('asking for a measure to be looked at again (spec 007, story 4)', () => {
  let api: Awaited<ReturnType<typeof startMeetingApp>>;
  let mod: Awaited<ReturnType<typeof startModerator>>;
  let other: Awaited<ReturnType<typeof startModerator>>;
  beforeAll(async () => {
    api = await startMeetingApp();
    mod = await startModerator(api, 'mod@x.test');
    other = await startModerator(api, 'other@x.test');
  });
  afterAll(() => api?.stop());

  let turn = 0;
  /** Eva, reported by Ana and with that measure, decided as from the page. */
  async function decided(kind: string, reporter?: Account, eva?: Account) {
    const name = `p${++turn}`;
    const who = eva ?? (await api.person(`${name}-e@x.test`, 'Eva'));
    const ana = reporter ?? (await api.person(`${name}-a@x.test`, 'Ana'));
    await api.meet(ana, who);
    const [card] = await api.cards(ana);
    await api.send(ana, 'POST', '/reports', {
      ticket: card?.ticket,
      reason: 'other',
      text: 'Me ha insultado',
    });
    const { rows } = await api.db.query(
      `select id from report where reporter = $1 and state = 'open'`,
      [ana.userId],
    );
    const answer = await other.post(`/denuncias/${rows[0].id}`, {
      reports: rows[0].id,
      kind,
      rule: 'harassment',
      note: 'Insultos',
    });
    expect(answer.statusCode).toBe(200);
    const [measure] = (await state(who)).measures;
    return { ana, eva: who, id: measure.id as string };
  }
  const state = async (who: Account) => (await api.send(who, 'GET', '/me/standing')).json();
  const appeal = (who: Account, id: string, text: unknown = 'No fui yo') =>
    api.send(who, 'POST', `/me/measures/${id}/appeal`, { text });
  const answer = (id: string, verdict: string, by = mod, text = 'Lo hemos vuelto a mirar.') =>
    by.post(`/reclamaciones/${id}`, { verdict, answer: text });

  it('is accepted: the measure and what it did are gone at once, and it is told', async () => {
    const { eva, id } = await decided('forever');
    expect((await appeal(eva, id)).statusCode).toBe(204);
    expect((await state(eva)).measures[0].appeal).toBe('waiting');
    expect((await mod.get()).body).toContain(id);
    const file = (await mod.get(`/reclamaciones/${id}`)).body;
    for (const shown of ['No fui yo', 'Insultos', 'Suspender para siempre', 'Me ha insultado']) {
      expect(file).toContain(shown);
    }
    for (const secret of ['@x.test', eva.userId, 'Ana']) expect(file).not.toContain(secret);

    await api.send(eva, 'PUT', `/me/measures/${id}/seen`);
    expect((await answer(id, 'accept')).statusCode).toBe(200);
    expect(await state(eva)).toMatchObject({
      state: 'good',
      measures: [{ id, appeal: 'accepted', answer: 'Lo hemos vuelto a mirar.', seen: false }],
    });
    expect((await api.send(eva, 'GET', '/me')).statusCode).toBe(200);
    expect((await mod.get()).body).not.toContain(id);
    // It no longer counts as something that was done before.
    const again = await decided('warning', undefined, eva);
    expect(again.id).not.toBe(id);
    const { rows } = await api.db.query(
      'select did, moderator from moderation_log where measure = $1 order by created_at',
      [id],
    );
    expect(rows.map(({ did }) => did)).toEqual(['decided', 'opened', 'answered']);
  });

  it('is rejected: the measure stays and the reason is told', async () => {
    const { eva, id } = await decided('week');
    await appeal(eva, id);
    expect((await answer(id, 'reject')).statusCode).toBe(200);
    expect(await state(eva)).toMatchObject({
      state: 'suspended',
      measures: [{ appeal: 'rejected', answer: 'Lo hemos vuelto a mirar.' }],
    });
  });

  it('leaves the other suspension of whoever has two', async () => {
    const eva = await api.person('two@x.test', 'Eva');
    const week = await decided('week', undefined, eva);
    await api.db.query(
      `insert into measure (person, person_hash, kind, rule, note) values ($1, 'h', 'forever', 'photo', '')`,
      [eva.userId],
    );
    await appeal(eva, week.id);
    await answer(week.id, 'accept');
    expect(await state(eva)).toMatchObject({ state: 'suspended', rule: 'photo' });
    expect((await state(eva)).until).toBeUndefined();
  });

  it('takes back asking for the age', async () => {
    const { eva, id } = await decided('age_check');
    await appeal(eva, id);
    await answer(id, 'accept');
    const told = await state(eva);
    expect([told.state, told.ageCheck]).toEqual(['good', undefined]);
  });

  it('is made once, in six months, with something written, and only on what is yours', async () => {
    const { ana, eva, id } = await decided('warning');
    expect((await appeal(ana, id)).statusCode).toBe(404);
    expect((await appeal(eva, 'nothing')).statusCode).toBe(404);
    for (const text of ['', '  ', 5, 'a'.repeat(1001)])
      expect((await appeal(eva, id, text)).statusCode).toBe(400);
    const both = await Promise.all([appeal(eva, id), appeal(eva, id)]);
    expect(both.map(({ statusCode }) => statusCode).sort()).toEqual([204, 409]);
    expect((await appeal(eva, id)).json().code).toBe('ALREADY_APPEALED');

    const old = await decided('warning');
    await api.db.query(
      `update measure set created_at = now() - interval '7 months' where id = $1`,
      [old.id],
    );
    expect((await appeal(old.eva, old.id)).json().code).toBe('TOO_LATE');
  });

  it('is answered once, with a text, and never by someone who took part', async () => {
    const { eva, id } = await decided('warning', mod.account);
    await appeal(eva, id);
    expect((await mod.get()).body).not.toContain(id);
    expect((await mod.get(`/reclamaciones/${id}`)).statusCode).toBe(404);
    expect((await answer(id, 'accept', mod)).statusCode).toBe(409);
    expect((await answer(id, 'accept', other, '')).statusCode).toBe(400);
    expect((await answer(id, 'perhaps', other)).statusCode).toBe(400);
    const both = await Promise.all([answer(id, 'accept', other), answer(id, 'reject', other)]);
    expect(both.map(({ statusCode }) => statusCode).sort()).toEqual([200, 409]);

    const own = await decided('warning', undefined, mod.account);
    await appeal(mod.account, own.id);
    expect((await answer(own.id, 'accept', mod)).statusCode).toBe(409);
  });

  it('is told by mail when it comes and when its seven days are over', async () => {
    const timer = api.app.get(NoticeTimer, { strict: false });
    await timer.run();
    const mails = async () =>
      (await api.mails()).filter(
        ({ to, subject }) => to === 'mod@x.test' && subject.startsWith('Miradas:'),
      );
    const before = (await mails()).length;
    const { eva, id } = await decided('warning');
    await appeal(eva, id);
    await timer.run();
    expect(await mails()).toHaveLength(before + 1);
    await api.db.query(
      `update appeal set created_at = now() - interval '8 days' where measure = $1`,
      [id],
    );
    expect((await mod.get()).body).toContain('class="late"');
    await timer.run();
    await timer.run();
    expect(await mails()).toHaveLength(before + 2);
  });

  it('tells whoever reported that it was looked at, until they read it', async () => {
    const { ana } = await decided('warning');
    expect((await state(ana)).reportAnswers).toEqual({ acted: 1, dismissed: 0 });
    expect((await api.send(ana, 'PUT', '/me/report-answers/seen')).statusCode).toBe(204);
    expect((await state(ana)).reportAnswers).toEqual({ acted: 0, dismissed: 0 });
  });

  it('keeps which rules were accepted, and only the ones of today', async () => {
    const zoe = await api.person('rules@x.test');
    await api.db.query('update profile set rules_version = 0 where user_id = $1', [zoe.userId]);
    const accept = (version: unknown) => api.send(zoe, 'PUT', '/me/rules', { version });
    for (const version of [0, 2, '1', undefined]) {
      const { statusCode, body } = await accept(version);
      expect([statusCode, JSON.parse(body).code]).toEqual([409, 'RULES_CHANGED']);
    }
    expect((await state(zoe)).rulesAccepted).toBe(false);
    expect((await accept(1)).statusCode).toBe(204);
    expect((await state(zoe)).rulesAccepted).toBe(true);
    const me = (await api.send(zoe, 'GET', '/me')).json();
    expect(me.complete).toBe(true);
  });

  it.each([
    ['/normas', 'menos de 18 años'],
    ['/proteccion-menores', 'explotación sexual'],
    ['/contacto', 'mailto:hola@miradas.test'],
  ])('can read %s without an account', async (url, text) => {
    const { statusCode, body, headers } = await api.app.inject({ url });
    expect(statusCode).toBe(200);
    expect(body).toContain(text);
    expect(body).toContain('<html lang="es">');
    expect(headers['content-security-policy']).toContain("default-src 'none'");
  });
});
