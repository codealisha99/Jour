import { useRef } from 'react';
import type { DayDetailDto, DayMediaDto } from '@jour/shared';
import { useEditorialReveal } from '../../lib/motion.js';
import { DailySummaryCard } from './DailySummaryCard.js';
import { EverythingCard } from './EverythingCard.js';
import { MediaCard } from './MediaCard.js';
import { MemoriesCard } from './MemoriesCard.js';
import { StudyCard } from './StudyCard.js';
import { VoiceNoteCard } from './VoiceNoteCard.js';

interface BentoGridProps {
  date: string;
  day: DayDetailDto | null;
  onDayUpdated: (day: DayDetailDto) => void;
  onMediaAdded: (media: DayMediaDto) => void;
}

export function BentoGrid({
  date,
  day,
  onDayUpdated,
  onMediaAdded,
}: BentoGridProps) {
  const gridRef = useRef<HTMLDivElement | null>(null);
  useEditorialReveal(gridRef, [date]);

  return (
    <div
      ref={gridRef}
      className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
    >
      <EverythingCard
        date={date}
        day={day}
        onDayUpdated={onDayUpdated}
        onMediaAdded={onMediaAdded}
      />
      <VoiceNoteCard date={date} day={day} onMediaAdded={onMediaAdded} />
      <StudyCard
        date={date}
        day={day}
        onDayUpdated={onDayUpdated}
        onMediaAdded={onMediaAdded}
      />
      <MemoriesCard
        date={date}
        day={day}
        onDayUpdated={onDayUpdated}
        onMediaAdded={onMediaAdded}
      />
      <MediaCard date={date} day={day} onMediaAdded={onMediaAdded} />
      <DailySummaryCard date={date} day={day} />
    </div>
  );
}
