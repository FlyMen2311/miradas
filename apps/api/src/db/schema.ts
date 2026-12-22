// The tables of specs 002 and 003 (their data-model.md). The first five are Better Auth's: property names are its field names, which
// its Drizzle adapter looks up; `better-auth/db` getAuthTables() lists them for our configuration.
import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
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
});

/** Keyed fingerprints of the ways in of those refused for their age; nothing here says who (research D5). */
export const blockedIdentity = pgTable('blocked_identity', {
  hash: text('hash').primaryKey(),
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
    expiresAt: at('expires_at'),
  },
  (table) => [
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
