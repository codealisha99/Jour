import { count } from 'drizzle-orm';
import type { Database as SqliteDatabase } from './index';
import * as d1Schema from './schema/index';
import type { PgDatabase } from './pg';
import * as pgSchema from './schema-pg/index';

export interface TableMigrationStats {
  table: string;
  sourceCount: number;
  targetBeforeCount: number;
  targetAfterCount: number;
  insertedCount: number;
}

export interface MigrationReport {
  dryRun: boolean;
  orphanReferences: Array<{ table: string; column: string; count: number }>;
  conflicts: Array<{ table: string; id: string; reason: string }>;
  tables: TableMigrationStats[];
  verified: boolean;
}

function toDate(value: Date | number | string | null | undefined): Date | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value;
  return new Date(value);
}

function toRequiredDate(value: Date | number | string): Date {
  return value instanceof Date ? value : new Date(value);
}

/**
 * Repeatable, idempotent D1 (SQLite) -> PostgreSQL migration utility.
 * Preserves all primary keys, foreign keys, timestamps, and Better Auth password hashes.
 * Uses ON CONFLICT DO NOTHING so existing PostgreSQL rows are never silently overwritten.
 * Never logs secrets, passwords, or session tokens.
 */
export async function migrateD1ToPg(
  sourceDb: SqliteDatabase,
  targetDb: PgDatabase,
  options: { dryRun?: boolean; batchSize?: number } = {}
): Promise<MigrationReport> {
  const dryRun = options.dryRun ?? false;
  const batchSize = options.batchSize ?? 200;

  // 1. Read all 11 source tables from D1
  const [
    srcUsers,
    srcSessions,
    srcAccounts,
    srcVerifications,
    srcDays,
    srcTags,
    srcSections,
    srcDayTags,
    srcShares,
    srcNotes,
    srcMedia,
  ] = await Promise.all([
    sourceDb.select().from(d1Schema.user),
    sourceDb.select().from(d1Schema.session),
    sourceDb.select().from(d1Schema.account),
    sourceDb.select().from(d1Schema.verification),
    sourceDb.select().from(d1Schema.days),
    sourceDb.select().from(d1Schema.tags),
    sourceDb.select().from(d1Schema.sections),
    sourceDb.select().from(d1Schema.dayTags),
    sourceDb.select().from(d1Schema.shares),
    sourceDb.select().from(d1Schema.notes),
    sourceDb.select().from(d1Schema.media),
  ]);

  // 2. Validate referential integrity in source data before writing
  const userIds = new Set(srcUsers.map((u) => u.id));
  const dayIds = new Set(srcDays.map((d) => d.id));
  const tagIds = new Set(srcTags.map((t) => t.id));
  const sectionIds = new Set(srcSections.map((s) => s.id));

  const orphanReferences: MigrationReport['orphanReferences'] = [];
  const checkOrphans = (table: string, column: string, missingCount: number) => {
    if (missingCount > 0) orphanReferences.push({ table, column, count: missingCount });
  };

  checkOrphans('session', 'user_id', srcSessions.filter((r) => !userIds.has(r.userId)).length);
  checkOrphans('account', 'user_id', srcAccounts.filter((r) => !userIds.has(r.userId)).length);
  checkOrphans('days', 'user_id', srcDays.filter((r) => !userIds.has(r.userId)).length);
  checkOrphans('tags', 'user_id', srcTags.filter((r) => !userIds.has(r.userId)).length);
  checkOrphans('sections', 'day_id', srcSections.filter((r) => !dayIds.has(r.dayId)).length);
  checkOrphans('day_tags', 'day_id', srcDayTags.filter((r) => !dayIds.has(r.dayId)).length);
  checkOrphans('day_tags', 'tag_id', srcDayTags.filter((r) => !tagIds.has(r.tagId)).length);
  checkOrphans('notes', 'section_id', srcNotes.filter((r) => !sectionIds.has(r.sectionId)).length);
  checkOrphans('media', 'user_id', srcMedia.filter((r) => !userIds.has(r.userId)).length);
  checkOrphans('media', 'day_id', srcMedia.filter((r) => !dayIds.has(r.dayId)).length);
  checkOrphans(
    'media',
    'section_id',
    srcMedia.filter((r) => r.sectionId !== null && !sectionIds.has(r.sectionId)).length
  );
  checkOrphans('shares', 'user_id', srcShares.filter((r) => !userIds.has(r.userId)).length);
  checkOrphans(
    'shares',
    'day_id',
    srcShares.filter((r) => r.dayId !== null && !dayIds.has(r.dayId)).length
  );

  if (orphanReferences.length > 0 && !dryRun) {
    throw new Error(
      `Aborting D1-to-PG migration: detected orphan foreign keys in ${orphanReferences
        .map((o) => `${o.table}.${o.column} (${o.count})`)
        .join(', ')}`
    );
  }

  // Helper to count rows in PG
  const getCounts = async () => {
    const countOne = async (tbl: Parameters<typeof targetDb.select>[0] extends never ? never : typeof pgSchema.user | typeof pgSchema.session | typeof pgSchema.account | typeof pgSchema.verification | typeof pgSchema.days | typeof pgSchema.tags | typeof pgSchema.sections | typeof pgSchema.dayTags | typeof pgSchema.shares | typeof pgSchema.notes | typeof pgSchema.media) => {
      const [row] = await targetDb.select({ c: count() }).from(tbl);
      return Number(row?.c ?? 0);
    };
    return {
      user: await countOne(pgSchema.user),
      session: await countOne(pgSchema.session),
      account: await countOne(pgSchema.account),
      verification: await countOne(pgSchema.verification),
      days: await countOne(pgSchema.days),
      tags: await countOne(pgSchema.tags),
      sections: await countOne(pgSchema.sections),
      day_tags: await countOne(pgSchema.dayTags),
      shares: await countOne(pgSchema.shares),
      notes: await countOne(pgSchema.notes),
      media: await countOne(pgSchema.media),
    };
  };

  const before = await getCounts();

  async function insertBatched<T extends Record<string, unknown>>(
    rows: T[],
    insertFn: (chunk: T[]) => Promise<void>
  ) {
    for (let i = 0; i < rows.length; i += batchSize) {
      await insertFn(rows.slice(i, i + batchSize));
    }
  }

  // 3. Import in topological FK order (parents before children)
  if (!dryRun) {
    await insertBatched(
      srcUsers.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        emailVerified: Boolean(u.emailVerified),
        image: u.image ?? null,
        username: u.username ?? null,
        bio: u.bio ?? null,
        isPublicProfile: Boolean(u.isPublicProfile),
        createdAt: toRequiredDate(u.createdAt),
        updatedAt: toRequiredDate(u.updatedAt),
      })),
      async (chunk) => {
        await targetDb.insert(pgSchema.user).values(chunk).onConflictDoNothing();
      }
    );

    await insertBatched(
      srcSessions.map((s) => ({
        id: s.id,
        expiresAt: toRequiredDate(s.expiresAt),
        token: s.token,
        createdAt: toRequiredDate(s.createdAt),
        updatedAt: toRequiredDate(s.updatedAt),
        ipAddress: s.ipAddress ?? null,
        userAgent: s.userAgent ?? null,
        userId: s.userId,
      })),
      async (chunk) => {
        await targetDb.insert(pgSchema.session).values(chunk).onConflictDoNothing();
      }
    );

    await insertBatched(
      srcAccounts.map((a) => ({
        id: a.id,
        accountId: a.accountId,
        providerId: a.providerId,
        userId: a.userId,
        accessToken: a.accessToken ?? null,
        refreshToken: a.refreshToken ?? null,
        idToken: a.idToken ?? null,
        accessTokenExpiresAt: toDate(a.accessTokenExpiresAt),
        refreshTokenExpiresAt: toDate(a.refreshTokenExpiresAt),
        scope: a.scope ?? null,
        password: a.password ?? null,
        createdAt: toRequiredDate(a.createdAt),
        updatedAt: toRequiredDate(a.updatedAt),
      })),
      async (chunk) => {
        await targetDb.insert(pgSchema.account).values(chunk).onConflictDoNothing();
      }
    );

    await insertBatched(
      srcVerifications.map((v) => ({
        id: v.id,
        identifier: v.identifier,
        value: v.value,
        expiresAt: toRequiredDate(v.expiresAt),
        createdAt: toDate(v.createdAt),
        updatedAt: toDate(v.updatedAt),
      })),
      async (chunk) => {
        await targetDb.insert(pgSchema.verification).values(chunk).onConflictDoNothing();
      }
    );

    await insertBatched(
      srcDays.map((d) => ({
        id: d.id,
        userId: d.userId,
        date: d.date,
        title: d.title,
        summary: d.summary,
        createdAt: toRequiredDate(d.createdAt),
        updatedAt: toRequiredDate(d.updatedAt),
      })),
      async (chunk) => {
        await targetDb.insert(pgSchema.days).values(chunk).onConflictDoNothing();
      }
    );

    await insertBatched(
      srcTags.map((t) => ({
        id: t.id,
        userId: t.userId,
        name: t.name,
        color: t.color,
      })),
      async (chunk) => {
        await targetDb.insert(pgSchema.tags).values(chunk).onConflictDoNothing();
      }
    );

    await insertBatched(
      srcSections.map((s) => ({
        id: s.id,
        dayId: s.dayId,
        sectionType: s.sectionType,
        title: s.title,
        sortOrder: s.sortOrder,
        isPublic: Boolean(s.isPublic),
        createdAt: toRequiredDate(s.createdAt),
        updatedAt: toRequiredDate(s.updatedAt),
      })),
      async (chunk) => {
        await targetDb.insert(pgSchema.sections).values(chunk).onConflictDoNothing();
      }
    );

    await insertBatched(
      srcDayTags.map((dt) => ({
        dayId: dt.dayId,
        tagId: dt.tagId,
      })),
      async (chunk) => {
        await targetDb.insert(pgSchema.dayTags).values(chunk).onConflictDoNothing();
      }
    );

    await insertBatched(
      srcShares.map((sh) => ({
        id: sh.id,
        userId: sh.userId,
        shareType: sh.shareType,
        dayId: sh.dayId ?? null,
        yearMonth: sh.yearMonth ?? null,
        publicToken: sh.publicToken,
        isActive: Boolean(sh.isActive),
        createdAt: toRequiredDate(sh.createdAt),
        expiresAt: toDate(sh.expiresAt),
      })),
      async (chunk) => {
        await targetDb.insert(pgSchema.shares).values(chunk).onConflictDoNothing();
      }
    );

    await insertBatched(
      srcNotes.map((n) => ({
        id: n.id,
        sectionId: n.sectionId,
        content: n.content,
        contentFormat: n.contentFormat,
        sortOrder: n.sortOrder,
        createdAt: toRequiredDate(n.createdAt),
        updatedAt: toRequiredDate(n.updatedAt),
      })),
      async (chunk) => {
        await targetDb.insert(pgSchema.notes).values(chunk).onConflictDoNothing();
      }
    );

    await insertBatched(
      srcMedia.map((m) => ({
        id: m.id,
        userId: m.userId,
        dayId: m.dayId,
        sectionId: m.sectionId ?? null,
        objectKey: m.objectKey,
        originalFilename: m.originalFilename,
        mimeType: m.mimeType,
        fileSize: m.fileSize,
        mediaType: m.mediaType,
        isPublic: Boolean(m.isPublic),
        createdAt: toRequiredDate(m.createdAt),
      })),
      async (chunk) => {
        await targetDb.insert(pgSchema.media).values(chunk).onConflictDoNothing();
      }
    );
  }

  const after = dryRun ? before : await getCounts();
  const sourceCounts = {
    user: srcUsers.length,
    session: srcSessions.length,
    account: srcAccounts.length,
    verification: srcVerifications.length,
    days: srcDays.length,
    tags: srcTags.length,
    sections: srcSections.length,
    day_tags: srcDayTags.length,
    shares: srcShares.length,
    notes: srcNotes.length,
    media: srcMedia.length,
  };

  const tableNames = Object.keys(sourceCounts) as Array<keyof typeof sourceCounts>;
  const tables: TableMigrationStats[] = tableNames.map((name) => ({
    table: name,
    sourceCount: sourceCounts[name],
    targetBeforeCount: before[name],
    targetAfterCount: after[name],
    insertedCount: after[name] - before[name],
  }));

  const conflicts: MigrationReport['conflicts'] = [];

  if (!dryRun) {
    const [
      pgUserIds,
      pgSessionIds,
      pgAccountIds,
      pgVerificationIds,
      pgDayIds,
      pgTagIds,
      pgSectionIds,
      pgDayTagKeys,
      pgShareIds,
      pgNoteIds,
      pgMediaIds,
    ] = await Promise.all([
      targetDb.select({ id: pgSchema.user.id }).from(pgSchema.user),
      targetDb.select({ id: pgSchema.session.id }).from(pgSchema.session),
      targetDb.select({ id: pgSchema.account.id }).from(pgSchema.account),
      targetDb.select({ id: pgSchema.verification.id }).from(pgSchema.verification),
      targetDb.select({ id: pgSchema.days.id }).from(pgSchema.days),
      targetDb.select({ id: pgSchema.tags.id }).from(pgSchema.tags),
      targetDb.select({ id: pgSchema.sections.id }).from(pgSchema.sections),
      targetDb.select({ dayId: pgSchema.dayTags.dayId, tagId: pgSchema.dayTags.tagId }).from(pgSchema.dayTags),
      targetDb.select({ id: pgSchema.shares.id }).from(pgSchema.shares),
      targetDb.select({ id: pgSchema.notes.id }).from(pgSchema.notes),
      targetDb.select({ id: pgSchema.media.id }).from(pgSchema.media),
    ]);

    const verifyIds = (table: string, srcIds: string[], targetIds: Set<string>) => {
      for (const id of srcIds) {
        if (!targetIds.has(id)) {
          conflicts.push({
            table,
            id,
            reason: 'Skipped during ON CONFLICT DO NOTHING (unique key conflict with existing target row)',
          });
        }
      }
    };

    verifyIds('user', srcUsers.map((r) => r.id), new Set(pgUserIds.map((r) => r.id)));
    verifyIds('session', srcSessions.map((r) => r.id), new Set(pgSessionIds.map((r) => r.id)));
    verifyIds('account', srcAccounts.map((r) => r.id), new Set(pgAccountIds.map((r) => r.id)));
    verifyIds('verification', srcVerifications.map((r) => r.id), new Set(pgVerificationIds.map((r) => r.id)));
    verifyIds('days', srcDays.map((r) => r.id), new Set(pgDayIds.map((r) => r.id)));
    verifyIds('tags', srcTags.map((r) => r.id), new Set(pgTagIds.map((r) => r.id)));
    verifyIds('sections', srcSections.map((r) => r.id), new Set(pgSectionIds.map((r) => r.id)));
    verifyIds(
      'day_tags',
      srcDayTags.map((r) => `${r.dayId}:${r.tagId}`),
      new Set(pgDayTagKeys.map((r) => `${r.dayId}:${r.tagId}`))
    );
    verifyIds('shares', srcShares.map((r) => r.id), new Set(pgShareIds.map((r) => r.id)));
    verifyIds('notes', srcNotes.map((r) => r.id), new Set(pgNoteIds.map((r) => r.id)));
    verifyIds('media', srcMedia.map((r) => r.id), new Set(pgMediaIds.map((r) => r.id)));
  }

  const verified =
    orphanReferences.length === 0 &&
    conflicts.length === 0 &&
    (dryRun || tables.every((t) => t.targetAfterCount >= t.sourceCount));

  return {
    dryRun,
    orphanReferences,
    conflicts,
    tables,
    verified,
  };
}
