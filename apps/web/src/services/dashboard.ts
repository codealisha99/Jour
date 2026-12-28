import {
  addDays,
  getDaysInMonth,
  parseDateString,
  type CalendarDaySummary,
  type DayDetailDto,
  type DayMediaDto,
  type DayNoteDto,
  type DaySectionDto,
  type SectionType,
} from '@jour/shared';
import { apiRequest } from './api.js';

export type DashboardEntryType = 'voice_note' | 'note' | 'study' | 'memory' | 'media';

export interface UnifiedDailyEntry {
  id: string;
  type: DashboardEntryType;
  title: string;
  content: string;
  date: string;
  createdAt: string;
  attachments?: DayMediaDto[];
  metadata?: Record<string, string | number | boolean>;
}

export interface StudyEntry {
  id: string;
  topic: string;
  subject: string;
  duration: string;
  notes: string;
  createdAt: string;
}

export interface JournalStats {
  totalDaysLogged: number;
  monthlyActivityPercent: number;
  activeDaysThisMonth: number;
  daysInMonth: number;
  currentStreak: number;
}

export interface DailySummaryCounts {
  notes: number;
  voiceNotes: number;
  studySessions: number;
  memories: number;
  totalMedia: number;
}

export function getTimeGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning!';
  if (hour < 17) return 'Good afternoon!';
  return 'Good evening!';
}

export function formatSidebarDatePill(dateStr: string): string {
  const { year, month, day } = parseDateString(dateStr);
  const utc = new Date(Date.UTC(year, month - 1, day));
  const mon = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' })
    .format(utc)
    .toUpperCase();
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' })
    .format(utc)
    .toUpperCase();
  return `${mon} ${String(day).padStart(2, '0')}, ${weekday}`;
}

export function formatHeaderDateParts(dateStr: string): {
  dayNumber: string;
  monthWeekday: string;
} {
  const { year, month, day } = parseDateString(dateStr);
  const utc = new Date(Date.UTC(year, month - 1, day));
  const mon = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(utc);
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(
    utc
  );
  return {
    dayNumber: String(day).padStart(2, '0'),
    monthWeekday: `${mon}, ${weekday}`,
  };
}

/**
 * Computes real journal statistics from calendar year summaries.
 */
export function computeJournalStats(
  yearDays: CalendarDaySummary[],
  referenceDate: string
): JournalStats {
  const { year, month } = parseDateString(referenceDate);
  const daysInMonth = getDaysInMonth(year, month);
  const loggedDates = new Set(
    yearDays
      .filter((d) => d.noteCount > 0 || d.mediaCount > 0 || Boolean(d.title.trim()))
      .map((d) => d.date)
  );

  const monthPrefix = `${year}-${String(month).padStart(2, '0')}-`;
  let activeDaysThisMonth = 0;
  for (const d of loggedDates) {
    if (d.startsWith(monthPrefix)) activeDaysThisMonth++;
  }

  const monthlyActivityPercent =
    daysInMonth > 0 ? Math.round((activeDaysThisMonth / daysInMonth) * 100) : 0;

  let currentStreak = 0;
  let cursor = referenceDate;
  if (!loggedDates.has(cursor)) {
    const yesterday = addDays(referenceDate, -1);
    if (loggedDates.has(yesterday)) {
      cursor = yesterday;
    }
  }
  while (loggedDates.has(cursor)) {
    currentStreak++;
    cursor = addDays(cursor, -1);
  }

  return {
    totalDaysLogged: loggedDates.size,
    monthlyActivityPercent,
    activeDaysThisMonth,
    daysInMonth,
    currentStreak,
  };
}

/**
 * Computes real snapshot counts for Today's Summary from a DayDetailDto.
 */
export function computeDailySummaryCounts(day: DayDetailDto | null): DailySummaryCounts {
  if (!day) {
    return { notes: 0, voiceNotes: 0, studySessions: 0, memories: 0, totalMedia: 0 };
  }

  let notes = 0;
  let studySessions = 0;
  let memoryNotes = 0;

  for (const sec of day.sections) {
    if (sec.sectionType === 'learning') {
      studySessions += sec.notes.length;
    } else if (sec.sectionType === 'memories') {
      memoryNotes += sec.notes.length;
    } else {
      notes += sec.notes.length;
    }
  }

  const voiceNotes = day.media.filter((m) => m.mediaType === 'audio').length;
  const imageMemories = day.media.filter((m) => m.mediaType === 'image').length;

  return {
    notes,
    voiceNotes,
    studySessions,
    memories: memoryNotes + imageMemories,
    totalMedia: day.media.length,
  };
}

export function formatStudyNoteMarkdown(input: {
  topic: string;
  subject?: string;
  duration?: string;
  notes?: string;
}): string {
  const lines = [`**Topic:** ${input.topic.trim()}`];
  if (input.subject?.trim()) lines.push(`**Subject:** ${input.subject.trim()}`);
  if (input.duration?.trim()) lines.push(`**Duration:** ${input.duration.trim()}`);
  if (input.notes?.trim()) lines.push('', input.notes.trim());
  return lines.join('\n');
}

export function parseStudyNote(note: DayNoteDto): StudyEntry {
  const lines = note.content.split('\n');
  let topic = '';
  let subject = '';
  let duration = '';
  const bodyLines: string[] = [];

  for (const line of lines) {
    if (line.startsWith('**Topic:**')) {
      topic = line.replace('**Topic:**', '').trim();
    } else if (line.startsWith('**Subject:**')) {
      subject = line.replace('**Subject:**', '').trim();
    } else if (line.startsWith('**Duration:**')) {
      duration = line.replace('**Duration:**', '').trim();
    } else {
      bodyLines.push(line);
    }
  }

  const notes = bodyLines.join('\n').trim();
  if (!topic) {
    topic = notes.split('\n')[0]?.slice(0, 80) || 'Study session';
  }

  return {
    id: note.id,
    topic,
    subject,
    duration,
    notes,
    createdAt: note.createdAt,
  };
}

/**
 * Ensures the day and a target section exist, then appends a new markdown note.
 */
export async function appendDashboardNote(params: {
  date: string;
  day: DayDetailDto | null;
  sectionType: SectionType;
  defaultSectionTitle: string;
  content: string;
}): Promise<{ day: DayDetailDto; note: DayNoteDto; section: DaySectionDto }> {
  let workingDay = params.day;
  if (!workingDay) {
    workingDay = await apiRequest<DayDetailDto>('/api/days', {
      method: 'POST',
      body: JSON.stringify({ date: params.date, initializeDefaults: true }),
    });
  }

  let section = workingDay.sections.find((s) => s.sectionType === params.sectionType);
  if (!section) {
    section = await apiRequest<DaySectionDto>(`/api/days/${params.date}/sections`, {
      method: 'POST',
      body: JSON.stringify({
        sectionType: params.sectionType,
        title: params.defaultSectionTitle,
      }),
    });
    workingDay = { ...workingDay, sections: [...workingDay.sections, section] };
  }

  const note = await apiRequest<DayNoteDto>(`/api/sections/${section.id}/notes`, {
    method: 'POST',
    body: JSON.stringify({ content: params.content, contentFormat: 'markdown' }),
  });

  const updatedSections = workingDay.sections.map((s) =>
    s.id === section!.id ? { ...s, notes: [...s.notes, note] } : s
  );

  return {
    day: { ...workingDay, sections: updatedSections },
    section,
    note,
  };
}
