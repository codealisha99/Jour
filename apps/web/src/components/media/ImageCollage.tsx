import { Expand } from 'lucide-react';
import type { DayMediaDto } from '@jour/shared';
import { buildApiUrl } from '../../services/api.js';

interface ImageCollageProps {
  images: DayMediaDto[];
  maxVisible?: number;
  onSelect?: (media: DayMediaDto) => void;
}

export function ImageCollage({ images, maxVisible = 6, onSelect }: ImageCollageProps) {
  if (images.length === 0) return null;
  const visible = images.slice(0, maxVisible);
  const overflow = images.length - visible.length;

  return (
    <div
      className={`grid gap-2 ${
        visible.length === 1
          ? 'grid-cols-1'
          : visible.length === 2
            ? 'grid-cols-2'
            : 'grid-cols-2 sm:grid-cols-3'
      }`}
    >
      {visible.map((img, idx) => {
        const src = buildApiUrl(`/api/media/${img.id}`);
        const isLastOverflow = overflow > 0 && idx === visible.length - 1;
        return (
          <button
            key={img.id}
            type="button"
            onClick={() => onSelect?.(img)}
            aria-label={`View memory ${img.originalFilename}`}
            className="group relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#262626] bg-[#080808] cursor-pointer"
          >
            <img
              src={src}
              alt={img.originalFilename}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
            {isLastOverflow ? (
              <span className="absolute inset-0 flex items-center justify-center bg-[#080808]/75 font-tile text-sm font-bold text-[#FFF3D9]">
                +{overflow} more
              </span>
            ) : (
              <span className="absolute right-2 top-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#080808]/75 text-[#FFF3D9] opacity-0 transition-opacity group-hover:opacity-100">
                <Expand className="h-3 w-3" aria-hidden="true" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
