import { and, desc, eq, inArray } from 'drizzle-orm';
import { createDb, days, dayTags, notes, sections, tags } from '@jour/database';
import type { DayTagDto, SearchResponse, SearchResultItem, SectionType } from '@jour/shared';
import { ensureDay } from './journal.js';

export async function listUserTags(d1: D1Database, userId: string): Promise<DayTagDto[]> {
  const db = createDb(d1);
  return db
    .select({ id: tags.id, name: tags.name, color: tags.color })
    .from(tags)
    .where(eq(tags.userId, userId));
}

export async function createOrGetTag(
  d1: D1Database,
  userId: string,
  name: string,
  color = '#5B7C99'
): Promise<DayTagDto> {
  const db = createDb(d1);
  const normalized = name.trim().toLowerCase();
  const [existing] = await db
    .select({ id: tags.id, name: tags.name, color: tags.color })
    .from(tags)
    .where(and(eq(tags.userId, userId), eq(tags.name, normalized)))
    .limit(1);

  if (existing) return existing;

  const id = crypto.randomUUID();
  await db.insert(tags).values({ id, userId, name: normalized, color });
  return { id, name: normalized, color };
}

export async function deleteUserTag(d1: D1Database, userId: string, tagId: string): Promise<boolean> {
  const db = createDb(d1);
  const [existing] = await db
    .select({ id: tags.id })
    .from(tags)
    .where(and(eq(tags.id, tagId), eq(tags.userId, userId)))
    .limit(1);
  if (!existing) return false;
  await db.delete(tags).where(and(eq(tags.id, tagId), eq(tags.userId, userId)));
  return true;
}

export async function attachTagToDay(
  d1: D1Database,
  userId: string,
  date: string,
  input: { tagId?: string; name?: string; color?: string }
): Promise<DayTagDto | null> {
  const day = await ensureDay(d1, userId, date);
  const db = createDb(d1);

  let tag: DayTagDto | null = null;
  if (input.tagId) {
    const [found] = await db
      .select({ id: tags.id, name: tags.name, color: tags.color })
      .from(tags)
      .where(and(eq(tags.id, input.tagId), eq(tags.userId, userId)))
      .limit(1);
    tag = found ?? null;
  } else if (input.name) {
    tag = await createOrGetTag(d1, userId, input.name, input.color);
  }

  if (!tag) return null;

  await db
    .insert(dayTags)
    .values({ dayId: day.id, tagId: tag.id })
    .onConflictDoNothing();

  return tag;
}

export async function detachTagFromDay(
  d1: D1Database,
  userId: string,
  date: string,
  tagId: string
): Promise<boolean> {
  const db = createDb(d1);
  const [day] = await db
    .select({ id: days.id })
    .from(days)
    .where(and(eq(days.userId, userId), eq(days.date, date)))
    .limit(1);

  if (!day) return false;

  await db
    .delete(dayTags)
    .where(and(eq(dayTags.dayId, day.id), eq(dayTags.tagId, tagId)));

  return true;
}

export interface SearchParams {
  q?: string;
  year?: number;
  month?: number;
  category?: SectionType;
  tag?: string;
  limit?: number;
  offset?: number;
}

export async function searchJournal(
  d1: D1Database,
  userId: string,
  params: SearchParams
): Promise<SearchResponse> {
  const db = createDb(d1);

  const dayRows = await db
    .select()
    .from(days)
    .where(eq(days.userId, userId))
    .orderBy(desc(days.date));

  if (dayRows.length === 0) {
    return { items: [], total: 0 };
  }

  const dayIds = dayRows.map((d) => d.id);
  const sectionRows = await db
    .select()
    .from(sections)
    .where(inArray(sections.dayId, dayIds));

  const sectionIds = sectionRows.map((s) => s.id);
  const noteRows =
    sectionIds.length > 0
      ? await db.select().from(notes).where(inArray(notes.sectionId, sectionIds))
      : [];

  const dayTagRows = await db
    .select({
      dayId: dayTags.dayId,
      id: tags.id,
      name: tags.name,
      color: tags.color,
    })
    .from(dayTags)
    .innerJoin(tags, eq(dayTags.tagId, tags.id))
    .where(and(inArray(dayTags.dayId, dayIds), eq(tags.userId, userId)));

  const notesBySection = new Map<string, string[]>();
  for (const n of noteRows) {
    const arr = notesBySection.get(n.sectionId) ?? [];
    arr.push(n.content);
    notesBySection.set(n.sectionId, arr);
  }

  const sectionsByDay = new Map<string, typeof sectionRows>();
  for (const s of sectionRows) {
    const arr = sectionsByDay.get(s.dayId) ?? [];
    arr.push(s);
    sectionsByDay.set(s.dayId, arr);
  }

  const tagsByDay = new Map<string, DayTagDto[]>();
  for (const dt of dayTagRows) {
    const arr = tagsByDay.get(dt.dayId) ?? [];
    arr.push({ id: dt.id, name: dt.name, color: dt.color });
    tagsByDay.set(dt.dayId, arr);
  }

  const queryLower = params.q?.trim().toLowerCase() ?? '';
  const tagLower = params.tag?.trim().toLowerCase() ?? '';

  const matched: SearchResultItem[] = [];

  for (const d of dayRows) {
    const [yStr, mStr] = d.date.split('-');
    if (params.year && Number(yStr) !== params.year) continue;
    if (params.month && Number(mStr) !== params.month) continue;

    const dSections = sectionsByDay.get(d.id) ?? [];
    const dTags = tagsByDay.get(d.id) ?? [];

    if (params.category) {
      const hasCategory = dSections.some(
        (s) =>
          s.sectionType === params.category &&
          ((notesBySection.get(s.id)?.some((c) => c.trim().length > 0)) || s.sectionType === 'custom')
      );
      if (!hasCategory) continue;
    }

    if (tagLower) {
      const hasTag = dTags.some(
        (t) => t.name.toLowerCase() === tagLower || t.id === params.tag
      );
      if (!hasTag) continue;
    }

    const allNoteTexts: string[] = [];
    for (const s of dSections) {
      allNoteTexts.push(...(notesBySection.get(s.id) ?? []));
    }

    let snippet = d.summary || allNoteTexts.find((t) => t.trim().length > 0) || '';

    if (queryLower) {
      const inTitle = d.title.toLowerCase().includes(queryLower);
      const inSummary = d.summary.toLowerCase().includes(queryLower);
      const matchingNote = allNoteTexts.find((t) => t.toLowerCase().includes(queryLower));
      const matchingSec = dSections.find((s) => s.title.toLowerCase().includes(queryLower));

      if (!inTitle && !inSummary && !matchingNote && !matchingSec) {
        continue;
      }

      if (matchingNote) {
        snippet = matchingNote.slice(0, 180);
      } else if (inSummary) {
        snippet = d.summary.slice(0, 180);
      }
    }

    matched.push({
      date: d.date,
      title: d.title,
      summary: d.summary,
      snippet: snippet.slice(0, 180),
      sectionTypes: Array.from(new Set(dSections.map((s) => s.sectionType as SectionType))),
      tags: dTags,
      updatedAt: d.updatedAt instanceof Date ? d.updatedAt.toISOString() : new Date(d.updatedAt).toISOString(),
    });
  }

  const offset = params.offset ?? 0;
  const limit = params.limit ?? 30;
  return {
    items: matched.slice(offset, offset + limit),
    total: matched.length,
  };
}
