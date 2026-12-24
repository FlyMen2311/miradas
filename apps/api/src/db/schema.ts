// The tables of specs 002, 003 and 004 (their data-model.md). The first five are Better Auth's: property names are its field names, which
// its Drizzle adapter looks up; `better-auth/db` getAuthTables() lists them for our configuration.
import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const createdAt = () => at('created_at').notNull().default(sql`now()`);
const updatedAt = () => at('updated_at').notNull().default(sql`now()`);

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  /** Left empty: the person's name lives in their profile. */
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  /** The first time sign-up was finished; an account that never was is removed after 7 days (FR-009). */
  completedAt: at('completed_at'),
  lastSeenAt: at('last_seen_at').notNull().default(sql`now()`),
  inactivityWarnedAt: at('inactivity_warned_at'),
});

const userId = () =>
  text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' });

export const session = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: at('expires_at').notNull(),
    token: text('token').notNull().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    /** Better Auth's columns; never filled (principle III). */
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: userId(),
  },
  (table) => [index('session_user_id').on(table.userId)],
);

export const account = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: userId(),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: at('access_token_expires_at'),
    refreshTokenExpiresAt: at('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index('account_user_id').on(table.userId)],
);

export const verification = pgTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: at('expires_at').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index('verification_identifier').on(table.identifier)],
);

export const rateLimit = pgTable('rate_limit', {
  id: text('id').primaryKey(),
  key: text('key').notNull().unique(),
  count: integer('count').notNull(),
  lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
});

/** One per person. `name`, `gender` and `birthDate` stay empty until sign-up is finished. */
export const profile = pgTable('profile', {
  userId: userId().primaryKey(),
  name: text('name'),
  birthDate: date('birth_date', { mode: 'string' }),
  gender: text('gender', { enum: ['woman', 'man', 'non_binary'] }),
  secondChance: boolean('second_chance').notNull().default(false),
  /** Which rules were accepted, and when (spec 007, FR-019). */
  rulesVersion: integer('rules_version'),
  rulesAt: at('rules_at'),
});

/** Keyed fingerprints of the ways in of those refused for their age or suspended for good; nothing here says who. */
export const blockedIdentity = pgTable('blocked_identity', {
  hash: text('hash').primaryKey(),
  /** To give each their own explanation. */
  why: text('why', { enum: ['underage', 'suspended'] })
    .notNull()
    .default('underage'),
  expiresAt: at('expires_at').notNull(),
});

/** Who the person wants to meet. `seeks` and the two consent columns are filled and emptied together (FR-004). */
export const preference = pgTable('preference', {
  userId: userId().primaryKey(),
  seeks: text('seeks', { enum: ['woman', 'man', 'non_binary'] }).array(),
  consentAt: at('consent_at'),
  consentVersion: text('consent_version'),
  ageMin: integer('age_min'),
  ageMax: integer('age_max'),
});

/** The clean photo of each person; the image itself is in the object store. */
export const photo = pgTable('photo', {
  userId: userId().primaryKey(),
  /** Random: it says nothing about whose it is. */
  objectKey: text('object_key').notNull(),
  width: integer('width').notNull(),
  height: integer('height').notNull(),
  bytes: integer('bytes').notNull(),
  createdAt: createdAt(),
});

/**
 * Objects still to be removed from the store. A trigger of `photo` adds the key of every row that is deleted or
 * replaced, so no path, removal of the account included, can leave an image behind.
 */
export const pendingObjectDeletion = pgTable('pending_object_deletion', {
  objectKey: text('object_key').primaryKey(),
  createdAt: createdAt(),
});

/** What lets the server give back the permission to use someone's Apple account, encrypted (research D6). */
export const appleToken = pgTable('apple_token', {
  userId: userId().primaryKey(),
  refreshToken: text('refresh_token').notNull(),
});

/** Permissions still to be given back, filled by a trigger of `apple_token` as with the photos. Nothing says whose. */
export const pendingAppleRevocation = pgTable('pending_apple_revocation', {
  refreshToken: text('refresh_token').primaryKey(),
});

const person = (name: string) =>
  text(name)
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' });

/** Two people who spent a while in the same place. Never which place, nor when (spec 003, FR-006 and FR-007). */
export const coincidence = pgTable(
  'coincidence',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    personA: person('person_a'),
    personB: person('person_b'),
    /** 24 hours after the last time they completed it. */
    expiresAt: at('expires_at').notNull(),
  },
  (table) => [
    unique('coincidence_pair').on(table.personA, table.personB),
    // By code point, as the API orders them: the database's own language may order letters differently.
    check('coincidence_order', sql`${table.personA} collate "C" < ${table.personB} collate "C"`),
    index('coincidence_person_b').on(table.personB),
    index('coincidence_expires_at').on(table.expiresAt),
  ],
);

/** «Quitar»: who does not want to see whom for a while. Only the first one ever notices. */
export const dismissal = pgTable(
  'dismissal',
  { viewer: person('viewer'), person: person('person'), until: at('until').notNull() },
  (table) => [primaryKey({ columns: [table.viewer, table.person] })],
);

/**
 * The last look of someone at someone. It reaches the other at `arrives_at`; without it, the look is over and the row
 * only says that they cannot look again for 30 days (specs/004-miradas/data-model.md).
 */
export const look = pgTable(
  'look',
  {
    id: uuid('id').notNull().unique().defaultRandom(),
    sender: person('sender'),
    recipient: person('recipient'),
    sentAt: at('sent_at').notNull(),
    arrivesAt: at('arrives_at'),
    /** Whoever receives it does not want it. The sender is never told. */
    passed: boolean('passed').notNull().default(false),
  },
  (table) => [
    primaryKey({ columns: [table.sender, table.recipient] }),
    index('look_recipient').on(table.recipient),
    index('look_sent_at').on(table.sentAt),
    check('look_two_people', sql`${table.sender} <> ${table.recipient}`),
  ],
);

/** Apart from the looks, so that blocking or deleting an account does not give back the ones already spent. */
export const lookSpent = pgTable(
  'look_spent',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    person: person('person'),
    spentAt: at('spent_at').notNull(),
  },
  (table) => [
    index('look_spent_person').on(table.person),
    index('look_spent_spent_at').on(table.spentAt),
  ],
);

/** «Os habéis mirado»: both said yes. */
export const mutual = pgTable(
  'mutual',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    personA: person('person_a'),
    personB: person('person_b'),
    seenA: boolean('seen_a').notNull().default(false),
    seenB: boolean('seen_b').notNull().default(false),
    /** Fingerprints of their addresses, to report whoever deletes the account; empty until the first message. */
    hashA: text('hash_a'),
    hashB: text('hash_b'),
    /** Number of the last message each has seen; empty if the chat was never opened. It only goes up. */
    readA: integer('read_a'),
    readB: integer('read_b'),
    /** They had marked each other and met again (spec 006). */
    again: boolean('again').notNull().default(false),
  },
  (table) => [
    unique('mutual_pair').on(table.personA, table.personB),
    check('mutual_order', sql`${table.personA} collate "C" < ${table.personB} collate "C"`),
    index('mutual_person_b').on(table.personB),
  ],
);

/**
 * Who has secretly marked whom (spec 006). Nobody but the marker can ever tell. The database erases them when they no
 * longer hold, whatever the path (0015_mark-triggers.sql).
 */
export const mark = pgTable(
  'mark',
  {
    id: uuid('id').notNull().unique().defaultRandom(),
    marker: person('marker'),
    person: person('person'),
    expiresAt: at('expires_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.marker, table.person] }),
    index('mark_person').on(table.person),
    index('mark_expires_at').on(table.expiresAt),
    check('mark_two_people', sql`${table.marker} <> ${table.person}`),
  ],
);

/** Two who had marked each other and have met again. They are told once they are apart, and by `latest_at` in any case. */
export const reunion = pgTable(
  'reunion',
  {
    personA: person('person_a'),
    personB: person('person_b'),
    arrivesAt: at('arrives_at').notNull(),
    latestAt: at('latest_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.personA, table.personB] }),
    check('reunion_order', sql`${table.personA} collate "C" < ${table.personB} collate "C"`),
    index('reunion_person_b').on(table.personB),
    index('reunion_arrives_at').on(table.arrivesAt),
  ],
);

export const message = pgTable(
  'message',
  {
    /** Given by the phone, so that sending it again does not repeat it. */
    id: uuid('id').primaryKey(),
    mutual: uuid('mutual')
      .notNull()
      .references(() => mutual.id, { onDelete: 'cascade' }),
    number: integer('number').notNull(),
    /** One of the two; it goes with the pair, so it needs no reference of its own. */
    sender: text('sender').notNull(),
    body: text('body').notNull(),
    sentAt: at('sent_at').notNull(),
  },
  (table) => [
    unique('message_number').on(table.mutual, table.number),
    index('message_sender').on(table.sender, table.sentAt),
    check('message_body', sql`char_length(${table.body}) between 1 and 1000`),
  ],
);

/** What is kept of a message for a report; `reported` says whether the reported person wrote it. */
export type KeptMessage = { reported: boolean; text: string; sentAt: string };

/** A chat that the other person ended. Its messages are never shown: they are only for a report. */
export const endedChat = pgTable(
  'ended_chat',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    keeper: person('keeper'),
    /** Without a reference: the account may no longer exist. */
    person: text('person').notNull(),
    personHash: text('person_hash').notNull(),
    name: text('name').notNull(),
    messages: jsonb('messages').$type<KeptMessage[]>().notNull(),
    endsAt: at('ends_at').notNull(),
  },
  (table) => [
    index('ended_chat_keeper').on(table.keeper),
    index('ended_chat_ends_at').on(table.endsAt),
  ],
);

/** Two who undid their contact: they do not see each other until then. */
export const apart = pgTable(
  'apart',
  {
    personA: person('person_a'),
    personB: person('person_b'),
    until: at('until').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.personA, table.personB] }),
    check('apart_order', sql`${table.personA} collate "C" < ${table.personB} collate "C"`),
    index('apart_person_b').on(table.personB),
  ],
);

/** Whose account is gone. The fingerprint lets the row find them again if they come back with the same address. */
const goneAccount = (name: string) =>
  text(name).references(() => user.id, { onDelete: 'set null' });

/**
 * A trigger gives the row a year when the blocked account is deleted, whatever deletes it (research D10); until then it
 * has no end.
 */
export const block = pgTable(
  'block',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    blocker: person('blocker'),
    blocked: goneAccount('blocked'),
    blockedHash: text('blocked_hash').notNull(),
    expiresAt: at('expires_at'),
  },
  (table) => [
    unique('block_pair').on(table.blocker, table.blocked),
    index('block_blocked').on(table.blocked),
    index('block_blocked_hash').on(table.blockedHash),
  ],
);

export const REPORT_REASONS = [
  'underage',
  'impersonation',
  'harassment',
  'photo',
  'other',
] as const;

/** What whoever moderates was told about it by mail: nothing, that it is there, or that it is late. */
const notified = () =>
  text('notified', { enum: ['no', 'new', 'late'] })
    .notNull()
    .default('no');

export const REPORT_STATES = ['open', 'dismissed', 'acted'] as const;

/** For the moderation of spec 007. The same trigger as in `block` gives it its end. */
export const report = pgTable(
  'report',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    createdAt: createdAt(),
    reporter: goneAccount('reporter'),
    reported: goneAccount('reported'),
    reportedHash: text('reported_hash').notNull(),
    reason: text('reason', { enum: REPORT_REASONS }).notNull(),
    text: text('text'),
    /** The last 50 of their chat; emptied a year after the report. */
    messages: jsonb('messages').$type<KeptMessage[]>(),
    state: text('state', { enum: REPORT_STATES }).notNull().default('open'),
    decidedAt: at('decided_at'),
    /** Whether the reporter has read that it was decided. */
    answerSeen: boolean('answer_seen').notNull().default(false),
    notified: notified(),
    expiresAt: at('expires_at'),
  },
  (table) => [
    index('report_state').on(table.state, table.createdAt),
    check('report_state_known', sql`${table.state} in ('open', 'dismissed', 'acted')`),
    check('report_decided', sql`(${table.state} = 'open') = (${table.decidedAt} is null)`),
    index('report_reporter').on(table.reporter),
    index('report_reported').on(table.reported),
    index('report_reported_hash').on(table.reportedHash),
    check(
      'report_reason',
      sql`${table.reason} in ('underage', 'impersonation', 'harassment', 'photo', 'other')`,
    ),
    check('report_text', sql`char_length(${table.text}) <= 500`),
  ],
);

/** The rules of the app that can be broken (spec 007). */
export const RULES = ['underage', 'impersonation', 'harassment', 'photo', 'name', 'other'] as const;

const RULE_LIST = sql.raw(RULES.map((rule) => `'${rule}'`).join(', '));

/** Who cannot use the app as usual: out of sight until a report is read, or suspended (spec 007, research D4). */
export const restriction = pgTable(
  'restriction',
  {
    person: person('person').primaryKey(),
    kind: text('kind', { enum: ['hidden', 'suspended'] }).notNull(),
    /** Null while it has no end. */
    until: at('until'),
    why: text('why', { enum: RULES }).notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    index('restriction_until').on(table.until),
    check('restriction_kind', sql`${table.kind} in ('hidden', 'suspended')`),
    check('restriction_until_kind', sql`${table.until} is null or ${table.kind} = 'suspended'`),
    check('restriction_why', sql`${table.why} in (${RULE_LIST})`),
  ],
);

export const MEASURES = [
  'photo_removed',
  'name_removed',
  'warning',
  'week',
  'forever',
  'age_check',
] as const;

/** What was decided about someone and why. A trigger gives those without an end a year once the account is gone. */
export const measure = pgTable(
  'measure',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    person: goneAccount('person'),
    personHash: text('person_hash').notNull(),
    kind: text('kind', { enum: MEASURES }).notNull(),
    rule: text('rule', { enum: RULES }).notNull(),
    /** The explanation, for whom it is about to read. */
    note: text('note').notNull(),
    automatic: boolean('automatic').notNull().default(false),
    createdAt: createdAt(),
    seenAt: at('seen_at'),
    annulledAt: at('annulled_at'),
    expiresAt: at('expires_at'),
  },
  (table) => [
    index('measure_person').on(table.person),
    index('measure_person_hash').on(table.personHash),
    index('measure_expires').on(table.expiresAt),
    check(
      'measure_kind',
      sql`${table.kind} in ('photo_removed', 'name_removed', 'warning', 'week', 'forever', 'age_check')`,
    ),
    check('measure_rule', sql`${table.rule} in (${RULE_LIST})`),
    check('measure_note', sql`char_length(${table.note}) <= 500`),
  ],
);

/** One for each measure (spec 007, FR-015). */
export const appeal = pgTable(
  'appeal',
  {
    measure: uuid('measure')
      .primaryKey()
      .references(() => measure.id, { onDelete: 'cascade' }),
    text: text('text').notNull(),
    createdAt: createdAt(),
    accepted: boolean('accepted'),
    answer: text('answer'),
    answeredAt: at('answered_at'),
    notified: notified(),
  },
  (table) => [
    check('appeal_text', sql`char_length(${table.text}) between 1 and 1000`),
    check(
      'appeal_answered',
      sql`(${table.accepted} is null) = (${table.answeredAt} is null) and (${table.accepted} is null) = (${table.answer} is null)`,
    ),
  ],
);

/** Proving one's age. The images are there only until someone decides; a trigger queues them for removal. */
export const ageCheck = pgTable(
  'age_check',
  {
    person: person('person').primaryKey(),
    state: text('state', { enum: ['asked', 'sent', 'proved'] }).notNull(),
    documentKey: text('document_key'),
    selfieKey: text('selfie_key'),
    sentAt: at('sent_at'),
    /** Null once it is proved. */
    expiresAt: at('expires_at'),
    notified: notified(),
  },
  (table) => [
    index('age_check_expires').on(table.expiresAt),
    check('age_check_state', sql`${table.state} in ('asked', 'sent', 'proved')`),
    check(
      'age_check_images',
      sql`(${table.state} = 'sent') = (${table.documentKey} is not null) and (${table.state} = 'sent') = (${table.selfieKey} is not null)`,
    ),
    check('age_check_end', sql`(${table.state} = 'proved') = (${table.expiresAt} is null)`),
  ],
);

export const PHOTO_PROBLEMS = ['nudity', 'violence', 'no_face'] as const;

/**
 * A photo nobody else sees yet (FR-012). Apart from `photo`, so that nothing that reads that one can show by mistake
 * what has not been checked. A trigger queues its image for removal, unless it became the person's photo.
 */
export const photoCandidate = pgTable(
  'photo_candidate',
  {
    person: person('person').primaryKey(),
    /** For the page of moderation: it says nothing about whose it is. */
    id: uuid('id').notNull().unique().defaultRandom(),
    objectKey: text('object_key').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    bytes: integer('bytes').notNull(),
    state: text('state', { enum: ['checking', 'review', 'rejected'] })
      .notNull()
      .default('checking'),
    reason: text('reason', { enum: PHOTO_PROBLEMS }),
    /** Rejected by a person: it is not looked at again. */
    final: boolean('final').notNull().default(false),
    createdAt: createdAt(),
    /** When it began to wait for a person. */
    reviewAt: at('review_at'),
    notified: notified(),
  },
  (table) => [
    index('photo_candidate_state').on(table.state, table.createdAt),
    check('photo_candidate_state', sql`${table.state} in ('checking', 'review', 'rejected')`),
    check('photo_candidate_reason', sql`${table.reason} in ('nudity', 'violence', 'no_face')`),
    check(
      'photo_candidate_why',
      sql`(${table.state} = 'checking') = (${table.reason} is null) and (${table.state} = 'review') = (${table.reviewAt} is not null)`,
    ),
  ],
);

/** Who may read the reports. Only a command on the server writes here (spec 007, research D3). */
export const moderator = pgTable('moderator', {
  person: person('person').primaryKey(),
  /** Encrypted: whoever reads the database cannot make codes. */
  totpSecret: text('totp_secret').notNull(),
  /** The period of the last code used: none is good twice. */
  lastPeriod: integer('last_period').notNull().default(0),
});

export const moderationSession = pgTable(
  'moderation_session',
  {
    /** The fingerprint of what the browser keeps. */
    hash: text('hash').primaryKey(),
    moderator: text('moderator')
      .notNull()
      .references(() => moderator.person, { onDelete: 'cascade' }),
    expiresAt: at('expires_at').notNull(),
  },
  (table) => [index('moderation_session_moderator').on(table.moderator)],
);

/** Who did what in moderation. A trigger refuses to change it; without foreign keys, so that nothing else does. */
export const moderationLog = pgTable(
  'moderation_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    moderator: text('moderator').notNull(),
    did: text('did', { enum: ['opened', 'decided', 'answered', 'age_seen', 'kept'] }).notNull(),
    report: uuid('report'),
    measure: uuid('measure'),
    /** The `id` of a photo that was waiting for a person. */
    photo: uuid('photo'),
    createdAt: createdAt(),
  },
  (table) => [index('moderation_log_created').on(table.createdAt)],
);

/** What must be handed to the authorities. A trigger refuses to delete it before (spec 007, research D9). */
export const keptEvidence = pgTable('kept_evidence', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** Null if it was a photo waiting to be published. */
  report: uuid('report'),
  moderator: text('moderator').notNull(),
  /** Encrypted: the photo and the messages. */
  content: text('content').notNull(),
  createdAt: createdAt(),
  toldAt: at('told_at'),
  reference: text('reference'),
});

/**
 * A phone that gets the notices of whoever is signed in on it (spec 008). It goes with the session, whatever ends it;
 * the token is personal data and is never logged.
 */
export const phone = pgTable(
  'phone',
  {
    sessionId: text('session_id')
      .primaryKey()
      .references(() => session.id, { onDelete: 'cascade' }),
    platform: text('platform', { enum: ['android', 'ios'] }).notNull(),
    /** Unique: a phone tells a single account. */
    token: text('token').notNull().unique(),
    updatedAt: updatedAt(),
  },
  (table) => [
    check('phone_platform', sql`${table.platform} in ('android', 'ios')`),
    check('phone_token', sql`char_length(${table.token}) between 1 and 4096`),
  ],
);

/** What each person wants to be told. Without a row, everything. */
export const noticeSetting = pgTable('notice_setting', {
  person: person('person').primaryKey(),
  looks: boolean('looks').notNull().default(true),
  messages: boolean('messages').notNull().default(true),
  coincidences: boolean('coincidences').notNull().default(true),
  /** The last time they were told of a coincidence: the next one waits (research D5). */
  coincidenceToldAt: at('coincidence_told_at'),
});

export const NOTICE_KINDS = [
  'look',
  'mutual',
  'again',
  'message',
  'coincidence',
  'account',
] as const;

/** Something to tell someone, until they see it or it stops making sense. Never what it says of whom. */
export const notice = pgTable(
  'notice',
  {
    person: person('person'),
    kind: text('kind', { enum: NOTICE_KINDS }).notNull(),
    /** The look, the pair or the coincidence; empty for the account, with a single one per person. */
    about: text('about').notNull().default(''),
    /** Empty once it is told: then it is only there to be taken away from their other phones. */
    dueAt: at('due_at'),
    expiresAt: at('expires_at').notNull(),
    tries: integer('tries').notNull().default(0),
  },
  (table) => [
    primaryKey({ columns: [table.person, table.kind, table.about] }),
    index('notice_due_at').on(table.dueAt),
    index('notice_expires_at').on(table.expiresAt),
    check(
      'notice_kind',
      sql`${table.kind} in (${sql.raw(NOTICE_KINDS.map((kind) => `'${kind}'`).join(', '))})`,
    ),
  ],
);
