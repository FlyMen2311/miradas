import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { NoticeTimer } from '../src/modules/moderation/adapters/notice-timer';
import { PHOTO_STORE, type PhotoStore } from '../src/modules/profile/application/photo-ports';
import { startMeetingApp } from './meeting-app';
import { startModerator } from './moderator';

const SECRETS = [
  'Zenobia',
  'Hortensia',
  'me ha amenazado',
  'por insultar',
  'no fui yo',
  'lo mantenemos',
];

describe('what the records and the mails say (spec 007, FR-021)', () => {
  let api: Awaited<ReturnType<typeof startMeetingApp>>;
  let mod: Awaited<ReturnType<typeof startModerator>>;
  beforeAll(async () => {
    api = await startMeetingApp();
    mod = await startModerator(api, 'mod@x.test');
  });
  afterAll(() => api?.stop());

  it('is never who, what nor why, also when something fails', async () => {
    const written: string[] = [];
    const listen = (stream: NodeJS.WriteStream) =>
      vi.spyOn(stream, 'write').mockImplementation((chunk) => {
        written.push(String(chunk));
        return true;
      });
    const spies = [listen(process.stdout), listen(process.stderr)];
    const people = [];
    try {
      const eva = await api.person('reported@x.test', 'Zenobia');
      const ana = await api.person('reporter@x.test', 'Hortensia');
      people.push(eva.userId, ana.userId, 'reported@x.test', 'reporter@x.test');
      api.photo(eva);
      await api.meet(ana, eva);
      const [card] = await api.cards(ana);
      const report = { ticket: card?.ticket, reason: 'harassment', text: 'me ha amenazado' };
      await api.send(ana, 'POST', '/reports', report);
      await api.app.get(NoticeTimer, { strict: false }).run();
      const { rows } = await api.db.query('select id from report');
      const id = rows[0].id;

      // The store does not answer: an error nobody expected.
      const store = api.app.get<PhotoStore>(PHOTO_STORE, { strict: false });
      store.get = () => Promise.reject(new Error(`Zenobia ${eva.userId}`));
      const failed = await mod.post(`/denuncias/${id}/conservar`, { reports: id, sure: 'yes' });
      expect(failed.statusCode).toBe(500);
      expect(failed.body).not.toContain('Zenobia');

      const decision = { reports: id, kind: 'week', rule: 'harassment', note: 'por insultar' };
      expect((await mod.post(`/denuncias/${id}`, decision)).statusCode).toBe(200);
      const standing = (await api.send(eva, 'GET', '/me/standing')).json();
      const measure = standing.measures[0].id;
      await api.send(eva, 'POST', `/me/measures/${measure}/appeal`, { text: 'no fui yo' });
      await api.app.get(NoticeTimer, { strict: false }).run();
      await mod.post(`/reclamaciones/${measure}`, { verdict: 'reject', answer: 'lo mantenemos' });
    } finally {
      for (const spy of spies) spy.mockRestore();
    }

    const records = written.join('');
    // Something was written, or this would prove nothing.
    expect(records.length).toBeGreaterThan(0);
    for (const secret of [...SECRETS, ...people]) expect(records).not.toContain(secret);

    const notices = (await api.mails()).filter(
      ({ to, subject }) => to === 'mod@x.test' && subject.startsWith('Miradas:'),
    );
    expect(notices.length).toBeGreaterThanOrEqual(2);
    for (const secret of [...SECRETS, ...people]) {
      expect(JSON.stringify(notices)).not.toContain(secret);
    }
  });
});
