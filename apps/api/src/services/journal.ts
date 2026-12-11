import { and, asc, eq, inArray } from 'drizzle-orm';
import { createDb, days, dayTags, media, notes, sections, tags } from '@jour/database';
import {
  DEFAULT_JOURNAL_SECTIONS,
  type ContentFormat,
  type DayDetailDto,
  type DayNoteDto,
  type DaySectionDto,
  type MediaType,
  type SectionType,
} from '@jour/shared';
import { deleteR2KeysSafely } from './media.js';

function toIso(d: Date): string {
  return d instanceof Date ? d.toISOString() : new Date(d).toISOString();
}

export async function getDayDetail(
  d1: D1Database,
  userId: string,
  date: string
): Promise<DayDetailDto | null> {
  const db = createDb(d1);

  const [dayRow] = await db
    .select()
    .from(days)
    .where(and(eq(days.userId, userId), eq(days.date, date)))
    .limit(1);

  if (!dayRow) return null;

  const sectionRows = await db
    .select()
    .from(sections)
    .where(eq(sections.dayId, dayRow.id))
    .orderBy(asc(sections.sortOrder), asc(sections.createdAt));

  const sectionIds = sectionRows.map((s) => s.id);
  const noteRows =
    sectionIds.length > 0
      ? await db
          .select()
          .from(notes)
          .where(inArray(notes.sectionId, sectionIds))
          .orderBy(asc(notes.sortOrder), asc(notes.createdAt))
      : [];

  const mediaRows = await db
    .select()
    .from(media)
    .where(and(eq(media.userId, userId), eq(media.dayId, dayRow.id)))
    .orderBy(asc(media.createdAt));

  const tagRows = await db
    .select({
      id: tags.id,
      name: tags.name,
      color: tags.color,
    })
    .from(dayTags)
    .innerJoin(tags, eq(dayTags.tagId, tags.id))
    .where(and(eq(dayTags.dayId, dayRow.id), eq(tags.userId, userId)));

  const notesBySection = new Map<string, DayNoteDto[]>();
  for (const n of noteRows) {
    const list = notesBySection.get(n.sectionId) ?? [];
    list.push({
      id: n.id,
      sectionId: n.sectionId,
      content: n.content,
      contentFormat: n.contentFormat as ContentFormat,
      sortOrder: n.sortOrder,
      createdAt: toIso(n.createdAt),
      updatedAt: toIso(n.updatedAt),
    });
    notesBySection.set(n.sectionId, list);
  }

  const sectionDtos: DaySectionDto[] = sectionRows.map((s) => ({
    id: s.id,
    dayId: s.dayId,
    sectionType: s.sectionType as SectionType,
    title: s.title,
    sortOrder: s.sortOrder,
    isPublic: Boolean(s.isPublic),
    notes: notesBySection.get(s.id) ?? [],
    createdAt: toIso(s.createdAt),
    updatedAt: toIso(s.updatedAt),
  }));

  return {
    id: dayRow.id,
    date: dayRow.date,
    title: dayRow.title,
    summary: dayRow.summary,
    sections: sectionDtos,
    media: mediaRows.map((m) => ({
      id: m.id,
      dayId: m.dayId,
      sectionId: m.sectionId,
      originalFilename: m.originalFilename,
      mimeType: m.mimeType,
      fileSize: m.fileSize,
      mediaType: m.mediaType as MediaType,
      isPublic: Boolean(m.isPublic),
      createdAt: toIso(m.createdAt),
    })),
    tags: tagRows,
    createdAt: toIso(dayRow.createdAt),
    updatedAt: toIso(dayRow.updatedAt),
  };
}

export async function ensureDay(
  d1: D1Database,
  userId: string,
  date: string,
  options: { title?: string; summary?: string; initializeDefaults?: boolean } = {}
): Promise<DayDetailDto> {
  const existing = await getDayDetail(d1, userId, date);
  if (existing) {
    return existing;
  }

  const db = createDb(d1);
  const now = new Date();
  const dayId = crypto.randomUUID();

  const insertResult = await db
    .insert(days)
    .values({
      id: dayId,
      userId,
      date,
      title: options.title ?? '',
      summary: options.summary ?? '',
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing();

  const createdByThisCall = (insertResult.meta?.changes ?? 0) > 0;

  if (createdByThisCall && options.initializeDefaults !== false) {
    await db.insert(sections).values(
      DEFAULT_JOURNAL_SECTIONS.map((sec, idx) => ({
        id: crypto.randomUUID(),
        dayId,
        sectionType: sec.sectionType,
        title: sec.title,
        sortOrder: idx,
        isPublic: false,
        createdAt: now,
        updatedAt: now,
      }))
    );
  }

  return (await getDayDetail(d1, userId, date))!;
}

export async function updateDay(
  d1: D1Database,
  userId: string,
  date: string,
  updates: { title?: string; summary?: string }
): Promise<DayDetailDto> {
  const current = await ensureDay(d1, userId, date);
  const db = createDb(d1);
  const now = new Date();

  await db
    .update(days)
    .set({
      ...(updates.title !== undefined ? { title: updates.title } : {}),
      ...(updates.summary !== undefined ? { summary: updates.summary } : {}),
      updatedAt: now,
    })
    .where(and(eq(days.id, current.id), eq(days.userId, userId)));

  return (await getDayDetail(d1, userId, date))!;
}

export async function deleteDay(
  d1: D1Database,
  bucket: R2Bucket,
  userId: string,
  date: string
): Promise<boolean> {
  const db = createDb(d1);
  const [existing] = await db
    .select({ id: days.id })
    .from(days)
    .where(and(eq(days.userId, userId), eq(days.date, date)))
    .limit(1);

  if (!existing) return false;

  // Delete R2 objects before deleting D1 row so partial R2 failures remain retryable
  const dayMedia = await db
    .select({ objectKey: media.objectKey })
    .from(media)
    .where(and(eq(media.dayId, existing.id), eq(media.userId, userId)));

  await deleteR2KeysSafely(
    bucket,
    dayMedia.map((m) => m.objectKey)
  );

  await db.delete(days).where(and(eq(days.id, existing.id), eq(days.userId, userId)));
  return true;
}

export async function createSection(
  d1: D1Database,
  userId: string,
  date: string,
  input: { sectionType: SectionType; title: string; sortOrder?: number }
): Promise<DaySectionDto> {
  const day = await ensureDay(d1, userId, date);
  const db = createDb(d1);
  const now = new Date();
  const id = crypto.randomUUID();
  const sortOrder = input.sortOrder ?? day.sections.length;

  await db.insert(sections).values({
    id,
    dayId: day.id,
    sectionType: input.sectionType,
    title: input.title,
    sortOrder,
    isPublic: false,
    createdAt: now,
    updatedAt: now,
  });

  await db.update(days).set({ updatedAt: now }).where(eq(days.id, day.id));

  return {
    id,
    dayId: day.id,
    sectionType: input.sectionType,
    title: input.title,
    sortOrder,
    isPublic: false,
    notes: [],
    createdAt: toIso(now),
    updatedAt: toIso(now),
  };
}

async function findOwnedSection(d1: D1Database, userId: string, sectionId: string) {
  const db = createDb(d1);
  const [row] = await db
    .select({
      section: sections,
      dayUserId: days.userId,
    })
    .from(sections)
    .innerJoin(days, eq(sections.dayId, days.id))
    .where(and(eq(sections.id, sectionId), eq(days.userId, userId)))
    .limit(1);
  return row?.section ?? null;
}

export async function updateSection(
  d1: D1Database,
  userId: string,
  sectionId: string,
  updates: { title?: string; sortOrder?: number; isPublic?: boolean }
): Promise<DaySectionDto | null> {
  const existing = await findOwnedSection(d1, userId, sectionId);
  if (!existing) return null;

  const db = createDb(d1);
  const now = new Date();

  const [updated] = await db
    .update(sections)
    .set({
      ...(updates.title !== undefined ? { title: updates.title } : {}),
      ...(updates.sortOrder !== undefined ? { sortOrder: updates.sortOrder } : {}),
      ...(updates.isPublic !== undefined ? { isPublic: updates.isPublic } : {}),
      updatedAt: now,
    })
    .where(eq(sections.id, sectionId))
    .returning();

  await db.update(days).set({ updatedAt: now }).where(eq(days.id, existing.dayId));

  const noteRows = await db
    .select()
    .from(notes)
    .where(eq(notes.sectionId, sectionId))
    .orderBy(asc(notes.sortOrder), asc(notes.createdAt));

  return {
    id: updated!.id,
    dayId: updated!.dayId,
    sectionType: updated!.sectionType as SectionType,
    title: updated!.title,
    sortOrder: updated!.sortOrder,
    isPublic: Boolean(updated!.isPublic),
    notes: noteRows.map((n) => ({
      id: n.id,
      sectionId: n.sectionId,
      content: n.content,
      contentFormat: n.contentFormat as ContentFormat,
      sortOrder: n.sortOrder,
      createdAt: toIso(n.createdAt),
      updatedAt: toIso(n.updatedAt),
    })),
    createdAt: toIso(updated!.createdAt),
    updatedAt: toIso(updated!.updatedAt),
  };
}

export async function deleteSection(
  d1: D1Database,
  userId: string,
  sectionId: string
): Promise<boolean> {
  const existing = await findOwnedSection(d1, userId, sectionId);
  if (!existing) return false;

  const db = createDb(d1);
  await db.delete(sections).where(eq(sections.id, sectionId));
  await db.update(days).set({ updatedAt: new Date() }).where(eq(days.id, existing.dayId));
  return true;
}

export async function createNote(
  d1: D1Database,
  userId: string,
  sectionId: string,
  input: { content: string; contentFormat?: ContentFormat }
): Promise<DayNoteDto | null> {
  const section = await findOwnedSection(d1, userId, sectionId);
  if (!section) return null;

  const db = createDb(d1);
  const existingNotes = await db
    .select({ id: notes.id })
    .from(notes)
    .where(eq(notes.sectionId, sectionId));

  const now = new Date();
  const id = crypto.randomUUID();
  const sortOrder = existingNotes.length;
  const contentFormat = input.contentFormat ?? 'markdown';

  await db.insert(notes).values({
    id,
    sectionId,
    content: input.content,
    contentFormat,
    sortOrder,
    createdAt: now,
    updatedAt: now,
  });

  await db.update(days).set({ updatedAt: now }).where(eq(days.id, section.dayId));

  return {
    id,
    sectionId,
    content: input.content,
    contentFormat,
    sortOrder,
    createdAt: toIso(now),
    updatedAt: toIso(now),
  };
}

async function findOwnedNote(d1: D1Database, userId: string, noteId: string) {
  const db = createDb(d1);
  const [row] = await db
    .select({
      note: notes,
      dayId: sections.dayId,
    })
    .from(notes)
    .innerJoin(sections, eq(notes.sectionId, sections.id))
    .innerJoin(days, eq(sections.dayId, days.id))
    .where(and(eq(notes.id, noteId), eq(days.userId, userId)))
    .limit(1);
  return row ?? null;
}

export async function updateNote(
  d1: D1Database,
  userId: string,
  noteId: string,
  updates: { content?: string; contentFormat?: ContentFormat; sortOrder?: number }
): Promise<DayNoteDto | null> {
  const owned = await findOwnedNote(d1, userId, noteId);
  if (!owned) return null;

  const db = createDb(d1);
  const now = new Date();

  const [updated] = await db
    .update(notes)
    .set({
      ...(updates.content !== undefined ? { content: updates.content } : {}),
      ...(updates.contentFormat !== undefined ? { contentFormat: updates.contentFormat } : {}),
      ...(updates.sortOrder !== undefined ? { sortOrder: updates.sortOrder } : {}),
      updatedAt: now,
    })
    .where(eq(notes.id, noteId))
    .returning();

  await db.update(days).set({ updatedAt: now }).where(eq(days.id, owned.dayId));

  return {
    id: updated!.id,
    sectionId: updated!.sectionId,
    content: updated!.content,
    contentFormat: updated!.contentFormat as ContentFormat,
    sortOrder: updated!.sortOrder,
    createdAt: toIso(updated!.createdAt),
    updatedAt: toIso(updated!.updatedAt),
  };
}

export async function deleteNote(
  d1: D1Database,
  userId: string,
  noteId: string
): Promise<boolean> {
  const owned = await findOwnedNote(d1, userId, noteId);
  if (!owned) return false;

  const db = createDb(d1);
  await db.delete(notes).where(eq(notes.id, noteId));
  await db.update(days).set({ updatedAt: new Date() }).where(eq(days.id, owned.dayId));
  return true;
}
