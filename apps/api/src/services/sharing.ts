import { and, desc, eq, inArray, like } from 'drizzle-orm';
import { createDb, days, media, notes, sections, shares, user as userTable } from '@jour/database';
import type {
  ContentFormat,
  MediaType,
  PublicDayDto,
  PublicShareViewDto,
  SectionType,
  ShareDto,
  ShareType,
} from '@jour/shared';
import { ensureDay } from './journal.js';

function toIso(d: Date): string {
  return d instanceof Date ? d.toISOString() : new Date(d).toISOString();
}

function generatePublicToken(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function listUserShares(d1: D1Database, userId: string): Promise<ShareDto[]> {
  const db = createDb(d1);
  const rows = await db
    .select({
      share: shares,
      dayDate: days.date,
    })
    .from(shares)
    .leftJoin(days, eq(shares.dayId, days.id))
    .where(eq(shares.userId, userId))
    .orderBy(desc(shares.createdAt));

  return rows.map(({ share, dayDate }) => ({
    id: share.id,
    shareType: share.shareType as ShareType,
    dayId: share.dayId,
    date: dayDate ?? null,
    yearMonth: share.yearMonth,
    publicToken: share.publicToken,
    isActive: Boolean(share.isActive),
    createdAt: toIso(share.createdAt),
    expiresAt: share.expiresAt ? toIso(share.expiresAt) : null,
  }));
}

export async function createShare(
  d1: D1Database,
  userId: string,
  input: { shareType: ShareType; date?: string; yearMonth?: string; expiresAt?: string | null }
): Promise<ShareDto> {
  const db = createDb(d1);
  let dayId: string | null = null;
  let dateValue: string | null = null;

  if (input.shareType === 'day') {
    if (!input.date) {
      throw new Error('Date is required for day share');
    }
    const day = await ensureDay(d1, userId, input.date);
    dayId = day.id;
    dateValue = day.date;
  }

  const now = new Date();
  const id = crypto.randomUUID();
  const publicToken = generatePublicToken();
  const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;

  await db.insert(shares).values({
    id,
    userId,
    shareType: input.shareType,
    dayId,
    yearMonth: input.shareType === 'month' ? input.yearMonth ?? null : null,
    publicToken,
    isActive: true,
    createdAt: now,
    expiresAt,
  });

  return {
    id,
    shareType: input.shareType,
    dayId,
    date: dateValue,
    yearMonth: input.shareType === 'month' ? input.yearMonth ?? null : null,
    publicToken,
    isActive: true,
    createdAt: toIso(now),
    expiresAt: expiresAt ? toIso(expiresAt) : null,
  };
}

export async function updateShare(
  d1: D1Database,
  userId: string,
  shareId: string,
  isActive: boolean
): Promise<ShareDto | null> {
  const db = createDb(d1);
  const [existing] = await db
    .select()
    .from(shares)
    .where(and(eq(shares.id, shareId), eq(shares.userId, userId)))
    .limit(1);

  if (!existing) return null;

  const [updated] = await db
    .update(shares)
    .set({ isActive })
    .where(and(eq(shares.id, shareId), eq(shares.userId, userId)))
    .returning();

  return {
    id: updated!.id,
    shareType: updated!.shareType as ShareType,
    dayId: updated!.dayId,
    yearMonth: updated!.yearMonth,
    publicToken: updated!.publicToken,
    isActive: Boolean(updated!.isActive),
    createdAt: toIso(updated!.createdAt),
    expiresAt: updated!.expiresAt ? toIso(updated!.expiresAt) : null,
  };
}

export async function deleteShare(d1: D1Database, userId: string, shareId: string): Promise<boolean> {
  const db = createDb(d1);
  const [existing] = await db
    .select({ id: shares.id })
    .from(shares)
    .where(and(eq(shares.id, shareId), eq(shares.userId, userId)))
    .limit(1);

  if (!existing) return false;
  await db.delete(shares).where(and(eq(shares.id, shareId), eq(shares.userId, userId)));
  return true;
}

async function buildPublicDays(
  d1: D1Database,
  userId: string,
  dayRows: Array<typeof days.$inferSelect>,
  requirePublicContent: boolean
): Promise<PublicDayDto[]> {
  if (dayRows.length === 0) return [];
  const db = createDb(d1);
  const dayIds = dayRows.map((d) => d.id);

  const publicSections = await db
    .select()
    .from(sections)
    .where(and(inArray(sections.dayId, dayIds), eq(sections.isPublic, true)));

  const secIds = publicSections.map((s) => s.id);
  const noteRows =
    secIds.length > 0
      ? await db.select().from(notes).where(inArray(notes.sectionId, secIds))
      : [];

  const publicMedia = await db
    .select()
    .from(media)
    .where(and(inArray(media.dayId, dayIds), eq(media.userId, userId), eq(media.isPublic, true)));

  const notesBySec = new Map<string, typeof noteRows>();
  for (const n of noteRows) {
    const arr = notesBySec.get(n.sectionId) ?? [];
    arr.push(n);
    notesBySec.set(n.sectionId, arr);
  }

  const sectionsByDay = new Map<string, typeof publicSections>();
  for (const s of publicSections) {
    const arr = sectionsByDay.get(s.dayId) ?? [];
    arr.push(s);
    sectionsByDay.set(s.dayId, arr);
  }

  const mediaByDay = new Map<string, typeof publicMedia>();
  for (const m of publicMedia) {
    const arr = mediaByDay.get(m.dayId) ?? [];
    arr.push(m);
    mediaByDay.set(m.dayId, arr);
  }

  const result: PublicDayDto[] = [];
  for (const d of dayRows) {
    const dSecs = (sectionsByDay.get(d.id) ?? []).sort((a, b) => a.sortOrder - b.sortOrder);
    const dMedia = mediaByDay.get(d.id) ?? [];

    if (requirePublicContent && dSecs.length === 0 && dMedia.length === 0) {
      continue;
    }

    result.push({
      date: d.date,
      title: d.title,
      summary: d.summary,
      sections: dSecs.map((s) => ({
        id: s.id,
        sectionType: s.sectionType as SectionType,
        title: s.title,
        notes: (notesBySec.get(s.id) ?? [])
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((n) => ({
            id: n.id,
            content: n.content,
            contentFormat: n.contentFormat as ContentFormat,
          })),
      })),
      media: dMedia.map((m) => ({
        id: m.id,
        originalFilename: m.originalFilename,
        mimeType: m.mimeType,
        fileSize: m.fileSize,
        mediaType: m.mediaType as MediaType,
      })),
    });
  }

  return result;
}

export async function resolvePublicShareByToken(
  d1: D1Database,
  token: string
): Promise<PublicShareViewDto | null> {
  const db = createDb(d1);
  const [row] = await db
    .select({
      share: shares,
      ownerName: userTable.name,
      ownerBio: userTable.bio,
    })
    .from(shares)
    .innerJoin(userTable, eq(shares.userId, userTable.id))
    .where(and(eq(shares.publicToken, token), eq(shares.isActive, true)))
    .limit(1);

  if (!row) return null;
  const { share, ownerName, ownerBio } = row;
  if (share.expiresAt && share.expiresAt.getTime() < Date.now()) {
    return null;
  }

  let dayRows: Array<typeof days.$inferSelect> = [];
  let requirePublicContent = true;

  if (share.shareType === 'day' && share.dayId) {
    dayRows = await db
      .select()
      .from(days)
      .where(and(eq(days.id, share.dayId), eq(days.userId, share.userId)));
    requirePublicContent = false; // Day itself is explicitly shared; still only public sections/media are included
  } else if (share.shareType === 'month' && share.yearMonth) {
    dayRows = await db
      .select()
      .from(days)
      .where(and(eq(days.userId, share.userId), like(days.date, `${share.yearMonth}-%`)))
      .orderBy(desc(days.date));
  } else if (share.shareType === 'profile') {
    dayRows = await db
      .select()
      .from(days)
      .where(eq(days.userId, share.userId))
      .orderBy(desc(days.date));
  }

  const publicDays = await buildPublicDays(d1, share.userId, dayRows, requirePublicContent);

  return {
    shareType: share.shareType as ShareType,
    ownerName,
    ownerBio: ownerBio ?? null,
    yearMonth: share.yearMonth,
    days: publicDays,
  };
}

export async function resolvePublicProfileByUsername(
  d1: D1Database,
  username: string
): Promise<PublicShareViewDto | null> {
  const db = createDb(d1);
  const [owner] = await db
    .select()
    .from(userTable)
    .where(and(eq(userTable.username, username.toLowerCase()), eq(userTable.isPublicProfile, true)))
    .limit(1);

  if (!owner) return null;

  const dayRows = await db
    .select()
    .from(days)
    .where(eq(days.userId, owner.id))
    .orderBy(desc(days.date));

  const publicDays = await buildPublicDays(d1, owner.id, dayRows, true);

  return {
    shareType: 'profile',
    ownerName: owner.name,
    ownerBio: owner.bio ?? null,
    yearMonth: null,
    days: publicDays,
  };
}

export async function resolvePublicMediaByToken(
  d1: D1Database,
  token: string,
  mediaId: string
) {
  const db = createDb(d1);
  const [shareRow] = await db
    .select()
    .from(shares)
    .where(and(eq(shares.publicToken, token), eq(shares.isActive, true)))
    .limit(1);

  if (!shareRow) return null;
  if (shareRow.expiresAt && shareRow.expiresAt.getTime() < Date.now()) return null;

  const [mediaRow] = await db
    .select({
      media,
      dayDate: days.date,
    })
    .from(media)
    .innerJoin(days, eq(media.dayId, days.id))
    .where(
      and(
        eq(media.id, mediaId),
        eq(media.userId, shareRow.userId),
        eq(media.isPublic, true)
      )
    )
    .limit(1);

  if (!mediaRow) return null;

  if (shareRow.shareType === 'day' && mediaRow.media.dayId !== shareRow.dayId) {
    return null;
  }
  if (shareRow.shareType === 'month' && shareRow.yearMonth && !mediaRow.dayDate.startsWith(shareRow.yearMonth)) {
    return null;
  }

  return mediaRow.media;
}

export async function resolvePublicMediaByUsername(
  d1: D1Database,
  username: string,
  mediaId: string
) {
  const db = createDb(d1);
  const [owner] = await db
    .select({ id: userTable.id })
    .from(userTable)
    .where(
      and(
        eq(userTable.username, username.toLowerCase()),
        eq(userTable.isPublicProfile, true)
      )
    )
    .limit(1);

  if (!owner) return null;

  const [mediaRow] = await db
    .select()
    .from(media)
    .where(
      and(
        eq(media.id, mediaId),
        eq(media.userId, owner.id),
        eq(media.isPublic, true)
      )
    )
    .limit(1);

  return mediaRow ?? null;
}
