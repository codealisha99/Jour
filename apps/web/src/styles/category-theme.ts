import type { SectionType } from '@jour/shared';

export interface CategoryVisual {
  bg: string;
  ink: string;
  label: string;
}

export const CATEGORY_VISUALS: Record<SectionType, CategoryVisual> = {
  learning: { bg: '#477FEA', ink: '#080808', label: 'Learning' },
  memories: { bg: '#F52D45', ink: '#080808', label: 'Memories' },
  work: { bg: '#FFC928', ink: '#080808', label: 'Work & Projects' },
  media: { bg: '#FFE58F', ink: '#080808', label: 'Media' },
  journal: { bg: '#2DD4BF', ink: '#080808', label: 'Journal' },
  custom: { bg: '#FB923C', ink: '#080808', label: 'Custom' },
};

const PRIORITY: SectionType[] = ['memories', 'work', 'learning', 'media', 'journal', 'custom'];

export function pickDayCategoryVisual(
  sectionTypes: SectionType[],
  mediaCount = 0
): CategoryVisual | null {
  if (sectionTypes.length === 0 && mediaCount === 0) return null;
  for (const key of PRIORITY) {
    if (sectionTypes.includes(key)) {
      return CATEGORY_VISUALS[key];
    }
  }
  if (mediaCount > 0) return CATEGORY_VISUALS.media;
  return CATEGORY_VISUALS.journal;
}
