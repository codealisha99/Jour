import { Mic, Square, Trash2, Upload } from 'lucide-react';

interface RecordingControlsProps {
  isRecording: boolean;
  elapsedSeconds: number;
  hasPreview: boolean;
  uploading: boolean;
  uploadProgress: number;
  levels: number[];
  onStart: () => void;
  onStop: () => void;
  onDiscard: () => void;
  onSave: () => void;
}

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function RecordingControls({
  isRecording,
  elapsedSeconds,
  hasPreview,
  uploading,
  uploadProgress,
  levels,
  onStart,
  onStop,
  onDiscard,
  onSave,
}: RecordingControlsProps) {
  return (
    <div className="space-y-3">
      {/* Waveform & timer */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#242424] bg-[#0B0B0B] px-3.5 py-3">
        <div
          className="flex flex-1 items-center gap-1 h-8"
          aria-hidden="true"
        >
          {levels.map((level, index) => {
            const heightPct = isRecording
              ? Math.max(18, Math.min(100, Math.round(level * 100)))
              : hasPreview
                ? 28 + ((index * 17) % 42)
                : 18;
            return (
              <span
                key={index}
                className={`flex-1 rounded-full transition-all duration-150 ${
                  isRecording
                    ? 'bg-[#F52D45]'
                    : hasPreview
                      ? 'bg-[#FFC928]'
                      : 'bg-[#2B2B2B]'
                }`}
                style={{ height: `${heightPct}%` }}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isRecording && (
            <span
              className="h-2 w-2 rounded-full bg-[#F52D45] animate-pulse"
              aria-hidden="true"
            />
          )}
          <span className="font-mono text-xs font-medium text-[#FFF3D9] tabular-nums">
            {formatDuration(elapsedSeconds)}
          </span>
        </div>
      </div>

      {/* Action controls */}
      <div className="flex flex-wrap items-center gap-2">
        {!isRecording && !hasPreview && (
          <button
            type="button"
            onClick={onStart}
            className="inline-flex items-center gap-2 rounded-full bg-[#F52D45] px-4 py-2 font-tile text-[11px] font-bold uppercase tracking-[0.14em] text-[#FFF3D9] transition hover:bg-[#ff4259] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC928]"
          >
            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
            Record
          </button>
        )}

        {isRecording && (
          <button
            type="button"
            onClick={onStop}
            className="inline-flex items-center gap-2 rounded-full bg-[#FFF3D9] px-4 py-2 font-tile text-[11px] font-bold uppercase tracking-[0.14em] text-[#080808] transition hover:bg-[#FFE58F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC928]"
          >
            <Square className="h-3 w-3 fill-current" aria-hidden="true" />
            Stop
          </button>
        )}

        {!isRecording && hasPreview && (
          <>
            <button
              type="button"
              onClick={onSave}
              disabled={uploading}
              className="inline-flex items-center gap-2 rounded-full bg-[#FFC928] px-4 py-2 font-tile text-[11px] font-bold uppercase tracking-[0.14em] text-[#080808] transition hover:bg-[#FFE58F] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFF3D9]"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              {uploading ? `Saving ${uploadProgress}%` : 'Save Voice Note'}
            </button>
            <button
              type="button"
              onClick={onDiscard}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#2A2A2A] px-3.5 py-2 font-tile text-[11px] font-bold uppercase tracking-[0.14em] text-[#A39E93] transition hover:border-[#444] hover:text-[#FFF3D9] disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Discard
            </button>
          </>
        )}
      </div>
    </div>
  );
}
