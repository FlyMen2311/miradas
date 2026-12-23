import type { AgeChecks, AgeFile, Seal } from './ports';

const DAYS = 14;
const REVIEW_HOURS = 72;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

type Cleaner = { clean(file: Buffer): Promise<{ jpeg: Buffer } | 'not-a-photo' | 'too-large'> };
type Images = {
  put(key: string, file: Buffer, type: string): Promise<void>;
  get(key: string): Promise<Buffer | null>;
};

export type SendResult = 'done' | 'NOT_ASKED' | 'NOT_A_PHOTO' | 'PHOTO_TOO_LARGE';
export const AGE_IMAGES = ['document', 'selfie'] as const;
export type AgeImage = (typeof AGE_IMAGES)[number];

/** Proving to be of age, only for those who were asked to (story 5, research D8). */
export class AgeChecking {
  constructor(
    private readonly checks: AgeChecks,
    private readonly images: Images,
    private readonly cleaner: Cleaner,
    private readonly seal: Seal,
    private readonly clock: () => Date,
    private readonly newId: () => string,
  ) {}

  /** Again, it takes the place of what was sent before, which is removed. */
  async send(userId: string, files: Record<AgeImage, Buffer>): Promise<SendResult> {
    if (!(await this.checks.isAsked(userId))) return 'NOT_ASKED';
    const clean = [];
    for (const image of AGE_IMAGES) {
      const result = await this.cleaner.clean(files[image]);
      if (result === 'not-a-photo') return 'NOT_A_PHOTO';
      if (result === 'too-large') return 'PHOTO_TOO_LARGE';
      clean.push({ key: `${this.newId()}.sealed`, jpeg: result.jpeg });
    }
    const [document, selfie] = clean;
    if (!document || !selfie) return 'NOT_A_PHOTO';
    // Queued for removal until they are someone's: whatever fails half way, nothing is left behind.
    await this.checks.queue([document.key, selfie.key]);
    for (const { key, jpeg } of clean) {
      const sealed = this.seal.close(jpeg.toString('base64'));
      await this.images.put(key, Buffer.from(sealed), 'application/octet-stream');
    }
    const keys = { document: document.key, selfie: selfie.key };
    const saved = await this.checks.save(userId, keys, this.ends());
    return saved ? 'done' : 'NOT_ASKED';
  }

  async waiting(moderator: string) {
    const now = this.clock();
    return (await this.checks.waiting(moderator)).map((one) => {
      const dueAt = new Date(one.sentAt.getTime() + REVIEW_HOURS * 3_600_000);
      return { ...one, dueAt, late: dueAt < now };
    });
  }

  /** By the measure that asked for it: an address does not carry whose it is. */
  async read(moderator: string, measure: string): Promise<AgeFile | null> {
    return UUID.test(measure) ? this.checks.read(moderator, measure) : null;
  }

  async image(moderator: string, measure: string, image: AgeImage): Promise<Buffer | null> {
    const file = await this.read(moderator, measure);
    const sealed = file && (await this.images.get(file[`${image}Key`]));
    return sealed ? Buffer.from(this.seal.open(sealed.toString()), 'base64') : null;
  }

  /** `seen` is the document that was on the page: another sent meanwhile has to be looked at first. */
  async decide(
    moderator: string,
    measure: string,
    { verdict, seen }: { verdict: string; seen: string },
  ): Promise<'done' | 'INCOMPLETE' | 'ALREADY_DECIDED'> {
    if (verdict !== 'adult' && verdict !== 'minor' && verdict !== 'again') return 'INCOMPLETE';
    const file = await this.read(moderator, measure);
    if (!file || file.documentKey !== seen) return 'ALREADY_DECIDED';
    const first = await this.checks.decide(
      moderator,
      measure,
      seen,
      verdict,
      this.clock(),
      this.ends(),
    );
    return first ? 'done' : 'ALREADY_DECIDED';
  }

  private ends = () => new Date(this.clock().getTime() + DAYS * 86_400_000);
}
