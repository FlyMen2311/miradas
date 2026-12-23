import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { NoticeTimer } from '../src/modules/moderation/adapters/notice-timer';
import { type Account, startMeetingApp } from './meeting-app';
import { startModerator } from './moderator';

describe('reading the reports and deciding (spec 007, story 1)', () => {
  let api: Awaited<ReturnType<typeof startMeetingApp>>;
  let mod: Awaited<ReturnType<typeof startModerator>>;
  let other: Awaited<ReturnType<typeof startModerator>>;
  beforeAll(async () => {
    api = await startMeetingApp();
    mod = await startModerator(api, 'mod@x.test');
    other = await startModerator(api, 'other@x.test');
  });
  afterAll(() => api?.stop());
  beforeEach(() => api.db.query('delete from report'));

  const rows = async (query: string, ...values: unknown[]) =>
    (await api.db.query(query, values)).rows;
  async function report(reporter: Account, person: Account, reason = 'photo', text?: string) {
    await api.meet(reporter, person);
    const [card] = await api.cards(reporter);
    const body = { ticket: card?.ticket, reason, ...(text ? { text } : {}) };
    expect((await api.send(reporter, 'POST', '/reports', body)).statusCode).toBe(204);
    const [row] = await rows(
      'select id from report where reporter = $1 order by created_at desc',
      reporter.userId,
    );
    return row.id as string;
  }
  let turn = 0;
  async function reported(reason?: string, text?: string) {
    const name = `p${++turn}`;
    const ana = await api.person(`${name}-a@x.test`, 'Ana');
    const eva = await api.person(`${name}-e@x.test`, 'Eva');
    return { ana, eva, id: await report(ana, eva, reason, text) };
  }
  const decide = (id: string, kind: string, by = mod, more: Record<string, string> = {}) =>
    by.post(`/denuncias/${id}`, {
      reports: id,
      kind,
      ...(kind === 'dismiss' ? {} : { rule: 'harassment', note: 'Has insultado a otra persona.' }),
      ...more,
    });
  const state = async (who: Account) => (await api.send(who, 'GET', '/me/standing')).json();

  it('lists by person, the most serious first and what is late marked', async () => {
    const [photo, harassment, age] = [
      await reported('photo'),
      await reported('harassment'),
      await reported('underage'),
    ];
    await api.db.query(`update report set created_at = now() - interval '73 hours' where id = $1`, [
      photo.id,
    ]);
    const more = await api.person('more@x.test');
    await report(more, photo.eva, 'other');

    const { body } = await mod.get();
    const order = [age.id, harassment.id, photo.id].map((id) => body.indexOf(id));
    expect(order.every((at) => at > 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(body.match(/<li>/g)).toHaveLength(3);
    expect(body).toContain('2 denuncias');
    expect(body.match(/class="late"/g)).toHaveLength(1);
    expect(body).toContain('Fuera de plazo desde hace 1 hora');
  });

  it('shows what is needed to decide and nothing else (FR-002)', async () => {
    const ana = await api.person('leak-ana@x.test', 'Ana');
    const eva = await api.person('leak-eva@x.test', 'Eva');
    const bea = await api.person('leak-bea@x.test', 'Bea');
    api.photo(eva);
    await api.send(eva, 'POST', '/visibility', { minutes: 30 });
    await api.send(eva, 'PUT', '/visibility/position', {
      latitude: 40.4168,
      longitude: -3.7038,
      accuracy: 5,
    });
    const [chat, apart] = [await api.join(ana, eva), await api.join(bea, eva)];
    const write = (who: Account, where: string, text: string) =>
      api.send(who, 'PUT', `/chats/${where}/messages/${randomUUID()}`, { text });
    await write(eva, chat, 'Te voy a <b>encontrar</b>');
    await write(eva, apart, 'Esto es de otra conversación');
    const { ticket } = (await api.send(ana, 'GET', `/chats/${chat}`)).json();
    await api.send(ana, 'POST', '/reports', {
      ticket,
      reason: 'harassment',
      text: 'Me da <script>miedo',
    });
    const [{ id }] = await rows('select id from report where reporter = $1', ana.userId);

    const { statusCode, body, headers } = await mod.get(`/denuncias/${id}`);
    expect(statusCode).toBe(200);
    for (const shown of [
      'Eva',
      ' años',
      'Acoso o amenazas',
      'Te voy a &lt;b&gt;encontrar',
      'Me da &lt;script&gt;miedo',
      '/foto',
    ]) {
      expect(body).toContain(shown);
    }
    const hidden = [
      '@x.test',
      ana.userId,
      eva.userId,
      'Ana',
      'Bea',
      '40.4',
      '3.70',
      'otra conversación',
      'non_binary',
      '<script',
    ];
    for (const secret of hidden) expect(body).not.toContain(secret);
    expect(headers['cache-control']).toBe('no-store');
    expect(headers['content-security-policy']).toContain("default-src 'none'");

    const image = await mod.get(`/denuncias/${id}/foto`);
    expect([image.statusCode, image.headers['cache-control'], image.body]).toEqual([
      200,
      'no-store',
      eva.userId,
    ]);
    expect(
      (
        await api.app.inject({
          url: `/moderacion/denuncias/${id}/foto`,
          headers: { cookie: ana.cookie },
        })
      ).statusCode,
    ).toBe(404);
    expect(await rows('select did, moderator from moderation_log where report = $1', id)).toEqual([
      { did: 'opened', moderator: mod.account.userId },
    ]);
  });

  it.each([
    ['photo_removed', 'select 1 from photo where user_id = $1'],
    ['name_removed', 'select 1 from profile where user_id = $1 and name is not null'],
  ])('can take it away: %s', async (kind, there) => {
    const { eva, id } = await reported();
    expect(await rows(there, eva.userId)).toHaveLength(1);
    expect((await decide(id, kind)).statusCode).toBe(200);
    expect(await rows(there, eva.userId)).toEqual([]);
    expect(await state(eva)).toMatchObject({
      state: 'good',
      measures: [{ kind, rule: 'harassment', seen: false }],
    });
  });

  it.each([
    ['warning', 'good', null],
    ['week', 'suspended', 7],
    ['forever', 'suspended', null],
    ['age_check', 'hidden', null],
  ])('can be %s, and the person reads it', async (kind, expected, days) => {
    const { ana, eva, id } = await reported();
    expect((await decide(id, kind)).statusCode).toBe(200);
    const told = await state(eva);
    expect(told.state).toBe(expected);
    expect(told.measures[0]).toMatchObject({ kind, note: 'Has insultado a otra persona.' });
    if (days)
      expect((new Date(told.until).getTime() - Date.now()) / 86_400_000).toBeCloseTo(days, 1);
    else expect(told.until).toBeUndefined();
    expect(told.ageCheck?.state).toBe(kind === 'age_check' ? 'asked' : undefined);
    expect((await state(ana)).reportAnswers).toEqual({ acted: 1, dismissed: 0 });
    const [log] = await rows(
      `select moderator, measure from moderation_log where report = $1 and did = 'decided'`,
      id,
    );
    expect(log).toEqual({ moderator: mod.account.userId, measure: told.measures[0].id });
  });

  it('dismisses, which gives back everything to whoever was out of sight', async () => {
    const { ana, eva, id } = await reported('underage');
    expect((await state(eva)).state).toBe('hidden');
    expect((await decide(id, 'dismiss')).statusCode).toBe(200);
    expect(await state(eva)).toMatchObject({ state: 'good', measures: [] });
    expect((await state(ana)).reportAnswers).toEqual({ acted: 0, dismissed: 1 });
    expect((await mod.get()).body).not.toContain(id);
  });

  it('leaves open what came in while it was being read, and the person out of sight for it', async () => {
    const { eva, id } = await reported('photo');
    const later = await report(await api.person('late@x.test'), eva, 'underage');
    expect((await decide(id, 'dismiss')).statusCode).toBe(200);
    expect(await rows('select id from report where state = $1', 'open')).toEqual([{ id: later }]);
    expect((await state(eva)).state).toBe('hidden');
  });

  it('counts the first decision only, also when two decide at the same time', async () => {
    const { eva, id } = await reported();
    const answers = await Promise.all([decide(id, 'warning'), decide(id, 'forever', other)]);
    expect(answers.map(({ statusCode }) => statusCode).sort()).toEqual([200, 409]);
    expect((await state(eva)).measures).toHaveLength(1);
    expect((await decide(id, 'week')).body).toContain('Otra persona ha decidido antes');
  });

  it('is never decided by someone who takes part in it, nor seen', async () => {
    const eva = await api.person('party@x.test', 'Eva');
    const mine = await report(mod.account, eva);
    const also = await report(await api.person('party-2@x.test'), eva);
    const about = await report(await api.person('party-3@x.test'), mod.account);
    for (const id of [mine, also, about]) {
      expect((await mod.get()).body).not.toContain(id);
      expect((await mod.get(`/denuncias/${id}`)).statusCode).toBe(404);
      expect((await mod.get(`/denuncias/${id}/foto`)).statusCode).toBe(404);
      expect((await decide(id, 'dismiss')).statusCode).toBe(409);
    }
    expect((await other.get()).body).toContain(mine);
    expect(await rows(`select id from report where state <> 'open'`)).toEqual([]);
  });

  it('asks for the rule and the explanation, and takes nothing it does not know', async () => {
    const { id } = await reported();
    const wrong: ({ kind: string } & Record<string, string>)[] = [
      { kind: '' },
      { kind: 'delete' },
      { kind: 'week', note: '' },
      { kind: 'week', rule: '' },
      { kind: 'week', note: 'a'.repeat(501) },
      { kind: 'week', reports: `${id},nothing` },
    ];
    for (const { kind, ...more } of wrong)
      expect((await decide(id, kind, mod, more)).statusCode).toBe(400);
    const again = await decide(id, 'week', mod, { rule: '', note: 'Lo <escrito>' });
    expect(again.body).toContain('>Lo &lt;escrito&gt;</textarea>');
    expect((await mod.get('/denuncias/nothing')).statusCode).toBe(404);
    expect(await rows(`select id from report where state <> 'open'`)).toEqual([]);
  });

  it('still keeps out whoever deleted the account before it was read', async () => {
    const { eva, id } = await reported('harassment');
    const [{ email }] = await rows('select email from "user" where id = $1', eva.userId);
    await api.send(eva, 'DELETE', '/me');
    const { body } = await mod.get(`/denuncias/${id}`);
    expect(body).toContain('Ha borrado su cuenta');
    expect(body).not.toContain('Eva');
    expect((await decide(id, 'week')).statusCode).toBe(400);
    expect((await decide(id, 'forever')).statusCode).toBe(200);
    await expect(api.signIn(email)).rejects.toThrow('SUSPENDED');
  });

  it('tells whoever moderates once that there is something, and once that it is late, without saying what', async () => {
    const mails = async () =>
      (await api.mails()).filter(
        ({ to, subject }) => to === 'mod@x.test' && subject.startsWith('Miradas:'),
      );
    const timer = api.app.get(NoticeTimer, { strict: false });
    await timer.run();
    const before = (await mails()).length;
    const { id } = await reported('photo', 'Un secreto');
    await reported('other');
    await Promise.all([timer.run(), timer.run()]);
    expect(await mails()).toHaveLength(before + 1);

    await api.db.query(`update report set created_at = now() - interval '73 hours' where id = $1`, [
      id,
    ]);
    await timer.run();
    await timer.run();
    const all = await mails();
    expect(all).toHaveLength(before + 2);
    expect(all.filter(({ subject }) => subject.includes('plazo'))).toHaveLength(1);
    for (const secret of ['secreto', 'Eva', 'Ana', 'foto', id, 'denuncia']) {
      expect(JSON.stringify(all)).not.toContain(secret);
    }
  });
});
