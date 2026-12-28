import { describe, expect, it } from 'vitest';
import type { CalendarDaySummary, DayDetailDto, DayNoteDto } from '@jour/shared';
import {
  computeDailySummaryCounts,
  computeJournalStats,
  formatHeaderDateParts,
  formatSidebarDatePill,
  formatStudyNoteMarkdown,
  getTimeGreeting,
  parseStudyNote,
} from '../apps/web/src/services/dashboard.js';

function makeSummary(date: string, overrides: Partial<CalendarDaySummary> = {}): CalendarDaySummary {
  return {
    date,
    title: '',
    noteCount: 0,
    mediaCount: 0,
    tags: [],
    ...overrides,
  };
}

describe('dashboard helpers', () => {
  it('formats sidebar date pill and header date parts consistently', () => {
    expect(formatSidebarDatePill('2026-12-28')).toBe('DEC 28, MONDAY');
    expect(formatHeaderDateParts('2026-12-28')).toEqual({
      dayNumber: '28',
      monthWeekday: 'Dec, Monday',
    });
  });

  it('returns time-of-day greetings for morning, afternoon, and evening', () => {
    expect(getTimeGreeting(new Date('2026-12-28T09:00:00'))).toBe('Good morning!');
    expect(getTimeGreeting(new Date('2026-12-28T14:00:00'))).toBe('Good afternoon!');
    expect(getTimeGreeting(new Date('2026-12-28T20:00:00'))).toBe('Good evening!');
  });

  it('computes journal statistics and streak including yesterday grace', () => {
    const yearDays: CalendarDaySummary[] = [
      makeSummary('2026-11-10', { noteCount: 1 }),
      makeSummary('2026-12-25', { noteCount: 2 }),
      makeSummary('2026-12-26', { mediaCount: 1 }),
      makeSummary('2026-12-27', { title: 'Sunday reflection' }),
      // 2026-12-28 not logged yet — streak should still count 25, 26, 27
      makeSummary('2026-12-01', { noteCount: 0, mediaCount: 0, title: '   ' }),
    ];

    const stats = computeJournalStats(yearDays, '2026-12-28');
    expect(stats.totalDaysLogged).toBe(4);
    expect(stats.activeDaysThisMonth).toBe(3);
    expect(stats.daysInMonth).toBe(31);
    expect(stats.monthlyActivityPercent).toBe(10);
    expect(stats.currentStreak).toBe(3);
  });

  it('computes daily summary counts from DayDetailDto', () => {
    const makeNote = (id: string, content = 'note'): DayNoteDto => ({
      id,
      sectionId: 'sec',
      content,
      contentFormat: 'markdown',
      sortOrder: 0,
      isPublic: false,
      createdAt: '2026-12-28T10:00:00.000Z',
      updatedAt: '2026-12-28T10:00:00.000Z',
    });

    const day: DayDetailDto = {
      id: 'day-1',
      date: '2026-12-28',
      title: 'Monday',
      summary: '',
      tags: [],
      createdAt: '2026-12-28T00:00:00.000Z',
      updatedAt: '2026-12-28T00:00:00.000Z',
      sections: [
        {
          id: 's1',
          dayId: 'day-1',
          sectionType: 'journal',
          title: 'Journal',
          sortOrder: 0,
          isPublic: false,
          notes: [makeNote('n1'), makeNote('n2')],
          createdAt: '',
          updatedAt: '',
        },
        {
          id: 's2',
          dayId: 'day-1',
          sectionType: 'learning',
          title: 'Learning',
          sortOrder: 1,
          isPublic: false,
          notes: [makeNote('n3')],
          createdAt: '',
          updatedAt: '',
        },
        {
          id: 's3',
          dayId: 'day-1',
          sectionType: 'memories',
          title: 'Memories',
          sortOrder: 2,
          isPublic: false,
          notes: [makeNote('n4')],
          createdAt: '',
          updatedAt: '',
        },
      ],
      media: [
        {
          id: 'm1',
          dayId: 'day-1',
          sectionId: 's1',
          originalFilename: 'voice.webm',
          mimeType: 'audio/webm',
          fileSize: 1024,
          mediaType: 'audio',
          isPublic: false,
          createdAt: '',
        },
        {
          id: 'm2',
          dayId: 'day-1',
          sectionId: 's3',
          originalFilename: 'photo.jpg',
          mimeType: 'image/jpeg',
          fileSize: 2048,
          mediaType: 'image',
          isPublic: false,
          createdAt: '',
        },
      ],
    };

    expect(computeDailySummaryCounts(null)).toEqual({
      notes: 0,
      voiceNotes: 0,
      studySessions: 0,
      memories: 0,
      totalMedia: 0,
    });

    expect(computeDailySummaryCounts(day)).toEqual({
      notes: 2,
      voiceNotes: 1,
      studySessions: 1,
      memories: 2,
      totalMedia: 2,
    });
  });

  it('formats and parses structured study markdown notes', () => {
    const md = formatStudyNoteMarkdown({
      topic: 'PostgreSQL CTEs',
      subject: 'Databases',
      duration: '45m',
      notes: 'Practiced writable CTEs for atomic inserts.',
    });

    const parsed = parseStudyNote({
      id: 'note-1',
      sectionId: 'sec-1',
      content: md,
      contentFormat: 'markdown',
      sortOrder: 0,
      isPublic: false,
      createdAt: '2026-12-28T12:00:00.000Z',
      updatedAt: '2026-12-28T12:00:00.000Z',
    });

    expect(parsed.topic).toBe('PostgreSQL CTEs');
    expect(parsed.subject).toBe('Databases');
    expect(parsed.duration).toBe('45m');
    expect(parsed.notes).toBe('Practiced writable CTEs for atomic inserts.');
  });
});
