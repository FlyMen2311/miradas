import type { Cases, DecisionResult, EvidenceStore, Seal } from './ports';

const REFERENCE_LENGTH = 200;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
/** Says no more: warning someone that they are being reported could spoil the investigation. */
const NOTE = 'Has incumplido las normas de Miradas.';

/** «Conservar y comunicar» (FR-016, research D9): suspends, removes the photo and keeps the proof, all at once. */
export class KeepEvidence {
  constructor(
    private readonly evidence: EvidenceStore,
    private readonly cases: Cases,
    private readonly photos: { get(key: string): Promise<Buffer | null> },
    private readonly seal: Seal,
    private readonly clock: () => Date,
  ) {}

  /** `listed` are the reports that were on the page, as when deciding. */
  async keep(moderator: string, id: string, listed: string): Promise<DecisionResult> {
    const found = UUID.test(id) ? await this.evidence.collect(moderator, id) : null;
    if (!found || [...found.reports].sort().join() !== listed.split(',').sort().join()) {
      return 'ALREADY_DECIDED';
    }
    // Fails here rather than erasing a photo that could not be read.
    const photo = found.photoKey ? await this.photos.get(found.photoKey) : null;
    if (found.photoKey && !photo) throw new Error('The photo could not be read');
    const content = { ...found.content, photo: photo?.toString('base64') ?? null };
    return this.cases.decide(
      moderator,
      {
        reports: found.reports,
        measure: { kind: 'forever', rule: 'other', note: NOTE },
        evidence: this.seal.close(JSON.stringify(content)),
      },
      this.clock(),
    );
  }

  pending() {
    return this.evidence.pending();
  }

  async told(id: string, reference: string): Promise<'done' | 'INCOMPLETE' | 'ALREADY_DECIDED'> {
    if (reference.length === 0 || reference.length > REFERENCE_LENGTH) return 'INCOMPLETE';
    if (!UUID.test(id)) return 'ALREADY_DECIDED';
    return (await this.evidence.told(id, reference, this.clock())) ? 'done' : 'ALREADY_DECIDED';
  }
}
