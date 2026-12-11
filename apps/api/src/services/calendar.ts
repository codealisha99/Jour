import { and, eq, gte, inArray, lte } from 'drizzle-orm';
import { createDb, days, media, notes, sections } from '@jour/database';
import type { CalendarDaySummary, SectionType } from '@jour/shared';

export async function getCalendarSummariesInRange(
  d1: D1Database,
  userId: string,
  startDate: string,
  endDate: string
): Promise<CalendarDaySummary[]> {
  const db = createDb(d1);

  const dayRows = await db
    .select({
      id: days.id,
      date: days.date,
      title: days.title,
      summary: days.summary,
    })
    .from(days)
    .where(
      and(
        eq(days.userId, userId),
        gte(days.date, startDate),
        lte(days.date, endDate)
      )
    );

  if (dayRows.length === 0) {
    return [];
  }

  const dayIds = dayRows.map((d) => d.id);

  const sectionRows = await db
    .select({
      id: sections.id,
      dayId: sections.dayId,
      sectionType: sections.sectionType,
    })
    .from(sections)
    .where(inArray(sections.dayId, dayIds));

  const sectionIds = sectionRows.map((s) => s.id);
  const noteRows =
    sectionIds.length > 0
      ? await db
          .select({ id: notes.id, sectionId: notes.sectionId })
          .from(notes)
          .where(inArray(notes.sectionId, sectionIds))
      : [];

  const mediaRows = await db
    .select({ id: media.id, dayId: media.dayId })
    .from(media)
    .where(and(eq(media.userId, userId), inArray(media.dayId, dayIds)));

  const sectionToDay = new Map<string, string>();
  const sectionTypesByDay = new Map<string, Set<SectionType>>();
  for (const sec of sectionRows) {
    sectionToDay.set(sec.id, sec.dayId);
    const set = sectionTypesByDay.get(sec.dayId) ?? new Set<SectionType>();
    set.add(sec.sectionType as SectionType);
    sectionTypesByDay.set(sec.dayId, set);
  }

  const noteCountByDay = new Map<string, number>();
  for (const n of noteRows) {
    const dayId = sectionToDay.get(n.sectionId);
    if (dayId) {
      noteCountByDay.set(dayId, (noteCountByDay.get(dayId) ?? 0) + 1);
    }
  }

  const mediaCountByDay = new Map<string, number>();
  for (const m of mediaRows) {
    mediaCountByDay.set(m.dayId, (mediaCountByDay.get(m.dayId) ?? 0) + 1);
  }

  return dayRows
    .map((d) => ({
      date: d.date,
      title: d.title,
      summary: d.summary,
      sectionTypes: Array.from(sectionTypesByDay.get(d.id) ?? []),
      noteCount: noteCountByDay.get(d.id) ?? 0,
      mediaCount: mediaCountByDay.get(d.id) ?? 0,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
