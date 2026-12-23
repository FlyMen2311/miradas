export type Marked = 'marked' | 'gone' | 'off' | 'full' | 'failed';

/** None of them says anything of the other person (spec 006, FR-003). */
export function markedAs(status: number | undefined, code: string | undefined): Marked {
  if (status === 204) return 'marked';
  if (status === 404) return 'gone';
  if (status === 409 && code === 'SECOND_CHANCE_OFF') return 'off';
  if (status === 409 && code === 'TOO_MANY_MARKS') return 'full';
  return 'failed';
}

/** With one confirmation, also when the second chance has to be turned on first (SC-001). */
export async function markThem(
  on: boolean,
  activate: () => Promise<boolean>,
  mark: () => Promise<Marked>,
): Promise<Marked> {
  if (!on && !(await activate())) return 'failed';
  return mark();
}
