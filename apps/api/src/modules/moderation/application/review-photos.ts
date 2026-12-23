import type { PhotoProblem, PhotoVerdict } from '../domain/photo-verdict';
import type { AskResult, CandidatePhotos, Seal, WaitingPhoto } from './ports';

const REVIEW_HOURS = 72;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const PROBLEMS: Record<string, PhotoProblem> = {
  nudity: 'nudity',
  violence: 'violence',
  no_face: 'no_face',
};

/** Doubtful photos, and those whose owner asked for a person to look at them (story 3). */
export class ReviewPhotos {
  constructor(
    private readonly candidates: CandidatePhotos,
    private readonly images: { get(key: string): Promise<Buffer | null> },
    private readonly seal: Seal,
    private readonly clock: () => Date,
  ) {}

  ask(userId: string): Promise<AskResult> {
    return this.candidates.ask(userId, this.clock());
  }

  async waiting(moderator: string) {
    const now = this.clock();
    return (await this.candidates.waiting(moderator)).map((one) => {
      const dueAt = new Date(one.reviewAt.getTime() + REVIEW_HOURS * 3_600_000);
      return { ...one, dueAt, late: dueAt < now };
    });
  }

  async read(moderator: string, id: string): Promise<WaitingPhoto | null> {
    return UUID.test(id) ? this.candidates.read(moderator, id) : null;
  }

  async image(moderator: string, id: string): Promise<Buffer | null> {
    const photo = await this.read(moderator, id);
    return photo && this.images.get(photo.key);
  }

  async decide(
    moderator: string,
    id: string,
    verdict: string,
  ): Promise<'done' | 'INCOMPLETE' | 'ALREADY_DECIDED'> {
    const reason = Object.hasOwn(PROBLEMS, verdict) ? PROBLEMS[verdict] : undefined;
    if (!reason && verdict !== 'publish') return 'INCOMPLETE';
    if (!UUID.test(id)) return 'ALREADY_DECIDED';
    const decided: PhotoVerdict = reason ? { result: 'rejected', reason } : { result: 'published' };
    const first = await this.candidates.decide(moderator, id, decided, this.clock());
    return first ? 'done' : 'ALREADY_DECIDED';
  }

  /** As with a report: suspends for good and keeps the proof (FR-016, research D9). */
  async keep(moderator: string, id: string): Promise<'done' | 'ALREADY_DECIDED'> {
    const found = await this.read(moderator, id);
    if (!found) return 'ALREADY_DECIDED';
    const photo = await this.images.get(found.key);
    // Fails here rather than erasing a photo that could not be read.
    if (!photo) throw new Error('The photo could not be read');
    const kept = await this.candidates.keep(
      moderator,
      id,
      (person) =>
        this.seal.close(JSON.stringify({ person, reports: [], photo: photo.toString('base64') })),
      this.clock(),
    );
    return kept ? 'done' : 'ALREADY_DECIDED';
  }
}
