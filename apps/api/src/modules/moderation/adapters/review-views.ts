import { asText, page } from '../../../pages/page';
import { yearsOld } from '../../encounters/domain/can-meet';
import type { Appealing } from '../application/appeals';
import type { AppealFile, CaseFile, ReadReport } from '../application/ports';
import type { Review } from '../application/review';
import { isPossible, MEASURES, type MeasureKind, RULES, type Rule } from '../domain/measures';

const LIST = '/moderacion';
const HOUR = 3_600_000;

const RULE: Record<Rule, string> = {
  underage: 'Parece menor de 18 años',
  impersonation: 'Se hace pasar por otra persona',
  harassment: 'Acoso o amenazas',
  photo: 'Foto inadecuada',
  name: 'Nombre inadecuado',
  other: 'Otro motivo',
};

const MEASURE: Record<MeasureKind, string> = {
  photo_removed: 'Retirar la foto',
  name_removed: 'Retirar el nombre',
  warning: 'Avisar',
  week: 'Suspender 7 días',
  forever: 'Suspender para siempre',
  age_check: 'Pedir que demuestre su edad',
};

const when = new Intl.DateTimeFormat('es-ES', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Europe/Madrid',
});
const hours = (from: Date, to: Date) => Math.floor((to.getTime() - from.getTime()) / HOUR);
const plural = (howMany: number, one: string, more: string) =>
  `${howMany} ${howMany === 1 ? one : more}`;

const deadline = (dueAt: Date, late: boolean, now: Date) =>
  late
    ? `<span class="late">Fuera de plazo desde hace ${plural(hours(dueAt, now), 'hora', 'horas')}</span>`
    : `Quedan ${plural(hours(now, dueAt), 'hora', 'horas')}`;

export function listPage(
  cases: Awaited<ReturnType<Review['list']>>,
  appeals: Awaited<ReturnType<Appealing['waiting']>>,
  now: Date,
): string {
  const items = cases.map(({ id, reports, hidden, dueAt, late }) => {
    const reasons = [...new Set(reports.map(({ reason }) => RULE[reason]))].join(', ');
    const waiting = hours(reports[0]?.createdAt ?? now, now);
    return `<li><a href="${LIST}/denuncias/${id}">${reasons}</a><br>${plural(reports.length, 'denuncia', 'denuncias')}, la primera hace ${plural(waiting, 'hora', 'horas')}. ${deadline(dueAt, late, now)}${hidden ? '. Su perfil está oculto hasta que decidas' : ''}</li>`;
  });
  const asked = appeals.map(
    ({ id, createdAt, dueAt, late }) =>
      `<li><a href="${LIST}/reclamaciones/${id}">Reclamación del ${when.format(createdAt)}</a><br>${deadline(dueAt, late, now)}</li>`,
  );
  return page(
    'Por revisar',
    `<h2>Denuncias</h2>${items.length > 0 ? `<ol>${items.join('')}</ol>` : '<p>No hay ninguna.</p>'}
<h2>Reclamaciones</h2>${asked.length > 0 ? `<ol>${asked.join('')}</ol>` : '<p>No hay ninguna.</p>'}
<form method="post" action="${LIST}/salir"><button>Salir</button></form>`,
  );
}

function reportItem({ reason, text, messages, createdAt }: ReadReport): string {
  const said = (messages ?? []).map(
    (one) =>
      `<li><strong>${one.reported ? 'Persona denunciada' : 'Quien denuncia'}</strong>, ${when.format(new Date(one.sentAt))}<blockquote>${asText(one.text)}</blockquote></li>`,
  );
  return `<li><strong>${RULE[reason]}</strong>, ${when.format(createdAt)}${text ? `<blockquote>${asText(text)}</blockquote>` : ''}${
    said.length > 0
      ? `<details><summary>${plural(said.length, 'mensaje', 'mensajes')}</summary><ol>${said.join('')}</ol></details>`
      : ''
  }</li>`;
}

export function casePage(
  id: string,
  { reports, person, hidden, provedAge, measures }: CaseFile,
  now: Date,
  error?: string,
  note = '',
): string {
  const address = `${LIST}/denuncias/${id}`;
  const age = person?.birthDate ? `, ${yearsOld(person.birthDate, now)} años` : '';
  const who = person
    ? `<h2>${asText(person.name ?? 'Sin nombre')}${age}</h2>
${person.hasPhoto ? `<img src="${address}/foto" alt="Foto de perfil de la persona denunciada">` : '<p>No tiene foto.</p>'}
${hidden ? '<p>Su perfil está oculto hasta que decidas.</p>' : ''}${provedAge ? '<p>Ya demostró que es mayor de 18 años.</p>' : ''}`
    : '<p>Ha borrado su cuenta. Solo puedes descartar la denuncia o impedir que vuelva.</p>';
  const before = measures.map(
    ({ kind, rule, note, createdAt }) =>
      `<li>${when.format(createdAt)}: ${MEASURE[kind]}. ${RULE[rule]}<blockquote>${asText(note)}</blockquote></li>`,
  );
  const kinds = MEASURES.filter((kind) => isPossible(kind, person !== null, provedAge));
  return page(
    'Denuncia',
    `${who}
<h2>${plural(reports.length, 'denuncia', 'denuncias')}</h2><ol>${reports.map(reportItem).join('')}</ol>
<h2>Medidas anteriores</h2>${before.length > 0 ? `<ul>${before.join('')}</ul>` : '<p>Ninguna.</p>'}
<h2>Decidir</h2>
<form method="post" action="${address}">
<input type="hidden" name="reports" value="${reports.map((one) => one.id).join(',')}">
<label for="kind">Qué se hace</label>
<select class="field" id="kind" name="kind" required><option value="">Elige</option><option value="dismiss">Descartar</option>${kinds.map((kind) => `<option value="${kind}">${MEASURE[kind]}</option>`).join('')}</select>
<label for="rule">Norma incumplida</label>
<select class="field" id="rule" name="rule"><option value="">Ninguna, la descarto</option>${RULES.map((rule) => `<option value="${rule}">${RULE[rule]}</option>`).join('')}</select>
<label for="note">Explicación que leerá la persona</label>
<p>No digas quién ha denunciado, cuándo ni en qué conversación.</p>
<textarea class="field" id="note" name="note" maxlength="500" rows="5">${asText(note)}</textarea>
<button>Decidir</button></form>
<p><a href="${LIST}">Volver sin decidir</a></p>`,
    error,
  );
}

export const decidedPage = (title: string, text: string) =>
  page(title, `<p>${text}</p><p><a href="${LIST}">Volver a la lista</a></p>`);

export function appealPage(id: string, file: AppealFile, error?: string, answer = ''): string {
  return page(
    'Reclamación',
    `<h2>Lo que se decidió</h2>
<p>${when.format(file.createdAt)}: ${MEASURE[file.kind]}. ${RULE[file.rule]}${file.automatic ? '. Lo detectó una máquina' : ''}</p><blockquote>${asText(file.note)}</blockquote>
${file.reports.length > 0 ? `<h2>Por estas denuncias</h2><ol>${file.reports.map(reportItem).join('')}</ol>` : ''}
<h2>Lo que dice la persona</h2>
<p>${when.format(file.appealedAt)}</p><blockquote>${asText(file.text)}</blockquote>
<h2>Responder</h2>
<form method="post" action="${LIST}/reclamaciones/${id}">
<label for="verdict">Decisión</label>
<select class="field" id="verdict" name="verdict" required><option value="">Elige</option><option value="accept">Tiene razón: quitar la medida</option><option value="reject">Mantener la medida</option></select>
<label for="answer">Respuesta que leerá la persona</label>
<p>No digas quién ha denunciado, cuándo ni en qué conversación.</p>
<textarea class="field" id="answer" name="answer" maxlength="1000" rows="5" required>${asText(answer)}</textarea>
<button>Responder</button></form>
<p><a href="${LIST}">Volver sin responder</a></p>`,
    error,
  );
}
