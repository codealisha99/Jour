export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface ApiSuccessResponse<T> {
  data: T;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  username: string | null;
  bio: string | null;
  isPublicProfile: boolean;
  createdAt: string;
  updatedAt: string;
}

export type SectionType = 'learning' | 'work' | 'memories' | 'media' | 'journal' | 'custom';
export type ContentFormat = 'markdown' | 'html' | 'json';
export type MediaType = 'image' | 'video' | 'audio' | 'document';
export type ShareType = 'day' | 'month' | 'profile';

export interface CalendarDaySummary {
  date: string; // YYYY-MM-DD
  title: string;
  summary: string;
  sectionTypes: SectionType[];
  noteCount: number;
  mediaCount: number;
}

export interface CalendarMonthResponse {
  year: number;
  month: number;
  days: CalendarDaySummary[];
}

export interface CalendarYearResponse {
  year: number;
  days: CalendarDaySummary[];
}

export interface DayNoteDto {
  id: string;
  sectionId: string;
  content: string;
  contentFormat: ContentFormat;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface DaySectionDto {
  id: string;
  dayId: string;
  sectionType: SectionType;
  title: string;
  sortOrder: number;
  isPublic: boolean;
  notes: DayNoteDto[];
  createdAt: string;
  updatedAt: string;
}

export interface DayMediaDto {
  id: string;
  dayId: string;
  sectionId: string | null;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  mediaType: MediaType;
  isPublic: boolean;
  createdAt: string;
}

export interface StorageUsageDto {
  environment: string;
  limitBytes: number;
  usedBytes: number;
  reservedBytes: number;
  availableBytes: number;
  percentUsed: number;
  fileCount: number;
}

export interface DayTagDto {
  id: string;
  name: string;
  color: string;
}

export interface DayDetailDto {
  id: string;
  date: string;
  title: string;
  summary: string;
  sections: DaySectionDto[];
  media: DayMediaDto[];
  tags: DayTagDto[];
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_JOURNAL_SECTIONS: Array<{ sectionType: SectionType; title: string }> = [
  { sectionType: 'learning', title: 'Learning' },
  { sectionType: 'work', title: 'Work and Projects' },
  { sectionType: 'memories', title: 'Memories' },
  { sectionType: 'media', title: 'Photos and Videos' },
  { sectionType: 'journal', title: 'Personal Journal' },
];

export interface SearchResultItem {
  date: string;
  title: string;
  summary: string;
  snippet: string;
  sectionTypes: SectionType[];
  tags: DayTagDto[];
  updatedAt: string;
}

export interface SearchResponse {
  items: SearchResultItem[];
  total: number;
}

export interface ShareDto {
  id: string;
  shareType: ShareType;
  dayId: string | null;
  date?: string | null;
  yearMonth: string | null;
  publicToken: string;
  isActive: boolean;
  createdAt: string;
  expiresAt: string | null;
}

export interface PublicDayDto {
  date: string;
  title: string;
  summary: string;
  sections: Array<{
    id: string;
    sectionType: SectionType;
    title: string;
    notes: Array<{
      id: string;
      content: string;
      contentFormat: ContentFormat;
    }>;
  }>;
  media: Array<{
    id: string;
    originalFilename: string;
    mimeType: string;
    fileSize: number;
    mediaType: MediaType;
  }>;
}

export interface PublicShareViewDto {
  shareType: ShareType;
  ownerName: string;
  ownerBio: string | null;
  yearMonth: string | null;
  days: PublicDayDto[];
}

export interface MonthTheme {
  month: number;
  name: string;
  shortName: string;
  accent: string;
  surface: string;
  ink: string;
}

export const MONTH_THEMES: MonthTheme[] = [
  { month: 1, name: 'January', shortName: 'JAN', accent: '#F26B6B', surface: '#FFF0F0', ink: '#611A1A' },
  { month: 2, name: 'February', shortName: 'FEB', accent: '#2563EB', surface: '#EFF6FF', ink: '#172554' },
  { month: 3, name: 'March', shortName: 'MAR', accent: '#1B5E3F', surface: '#ECFDF5', ink: '#064E3B' },
  { month: 4, name: 'April', shortName: 'APR', accent: '#0D9488', surface: '#F0FDFA', ink: '#134E4A' },
  { month: 5, name: 'May', shortName: 'MAY', accent: '#F97316', surface: '#FFF7ED', ink: '#7C2D12' },
  { month: 6, name: 'June', shortName: 'JUN', accent: '#EAB308', surface: '#FEFCE8', ink: '#713F12' },
  { month: 7, name: 'July', shortName: 'JUL', accent: '#65A30D', surface: '#F7FEE7', ink: '#365314' },
  { month: 8, name: 'August', shortName: 'AUG', accent: '#5B7C99', surface: '#F1F5F9', ink: '#1E293B' },
  { month: 9, name: 'September', shortName: 'SEP', accent: '#8B5CF6', surface: '#F5F3FF', ink: '#4C1D95' },
  { month: 10, name: 'October', shortName: 'OCT', accent: '#D97706', surface: '#FFFBEB', ink: '#78350F' },
  { month: 11, name: 'November', shortName: 'NOV', accent: '#0F766E', surface: '#F0FDFA', ink: '#115E59' },
  { month: 12, name: 'December', shortName: 'DEC', accent: '#B91C1C', surface: '#FEF2F2', ink: '#7F1D1D' },
];
