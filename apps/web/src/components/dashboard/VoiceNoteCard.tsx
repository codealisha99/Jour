import { useEffect, useMemo, useRef, useState } from 'react';
import { Mic, Volume2 } from 'lucide-react';
import type { DayDetailDto, DayMediaDto } from '@jour/shared';
import { buildApiUrl } from '../../services/api.js';
import { formatMediaBytes, uploadMediaFile } from '../../services/media-upload.js';
import { RecordingControls } from './RecordingControls.js';

interface VoiceNoteCardProps {
  date: string;
  day: DayDetailDto | null;
  onMediaAdded: (media: DayMediaDto) => void;
}

const BAR_COUNT = 18;
const IDLE_LEVELS = Array.from({ length: BAR_COUNT }, () => 0.18);

function pickRecorderMimeType(): { recorderType?: string; fileMimeType: string; extension: string } {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return { fileMimeType: 'audio/webm', extension: 'webm' };
  }
  if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus') || MediaRecorder.isTypeSupported('audio/webm')) {
    return {
      recorderType: MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm',
      fileMimeType: 'audio/webm',
      extension: 'webm',
    };
  }
  if (MediaRecorder.isTypeSupported('audio/mp4')) {
    return {
      recorderType: 'audio/mp4',
      fileMimeType: 'audio/mp4',
      extension: 'm4a',
    };
  }
  return { fileMimeType: 'audio/webm', extension: 'webm' };
}

export function VoiceNoteCard({ date, day, onMediaAdded }: VoiceNoteCardProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [levels, setLevels] = useState<number[]>(IDLE_LEVELS);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedMeta, setRecordedMeta] = useState<{ fileMimeType: string; extension: string }>({
    fileMimeType: 'audio/webm',
    extension: 'webm',
  });
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const savedAudio = useMemo(
    () => (day?.media ?? []).filter((item) => item.mediaType === 'audio'),
    [day?.media],
  );

  const defaultSectionId = useMemo(
    () => day?.sections.find((s) => s.sectionType === 'journal')?.id ?? day?.sections[0]?.id ?? null,
    [day?.sections],
  );

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close().catch(() => undefined);
      }
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function stopAudioAnalysis() {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    setLevels(IDLE_LEVELS);
  }

  async function handleStart() {
    setError(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setError('Audio recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeChoice = pickRecorderMimeType();
      setRecordedMeta({ fileMimeType: mimeChoice.fileMimeType, extension: mimeChoice.extension });

      const recorder = mimeChoice.recorderType
        ? new MediaRecorder(stream, { mimeType: mimeChoice.recorderType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeChoice.fileMimeType });
        setRecordedBlob(blob);
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        stopAudioAnalysis();
      };

      recorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
      setElapsedSeconds(0);

      timerRef.current = window.setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);

      // Live waveform visualization via Web Audio API when available
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          const data = new Uint8Array(analyser.frequencyBinCount);

          const tick = () => {
            analyser.getByteFrequencyData(data);
            const nextLevels = Array.from({ length: BAR_COUNT }, (_, idx) => {
              const bucket = data[idx % data.length] ?? 0;
              return 0.18 + (bucket / 255) * 0.82;
            });
            setLevels(nextLevels);
            rafRef.current = window.requestAnimationFrame(tick);
          };
          rafRef.current = window.requestAnimationFrame(tick);
        }
      } catch {
        // Fallback: static active bars if AudioContext is unavailable
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Microphone permission was denied.';
      setError(msg.includes('Permission') || msg.includes('NotAllowed')
        ? 'Microphone access was denied. Enable mic permissions to record a voice note.'
        : msg);
    }
  }

  function handleStop() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setIsRecording(false);
  }

  function handleDiscard() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setRecordedBlob(null);
    setElapsedSeconds(0);
    setError(null);
  }

  async function handleSave() {
    if (!recordedBlob) return;
    setUploading(true);
    setUploadProgress(0);
    setError(null);

    try {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const file = new File(
        [recordedBlob],
        `voice-note-${date}-${stamp}.${recordedMeta.extension}`,
        { type: recordedMeta.fileMimeType },
      );

      const saved = await uploadMediaFile({
        date,
        file,
        sectionId: defaultSectionId,
        onProgress: setUploadProgress,
      });

      onMediaAdded(saved);
      handleDiscard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload voice note.');
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  }

  return (
    <section
      aria-labelledby="voice-note-heading"
      className="flex flex-col justify-between gap-4 rounded-3xl border border-[#222222] bg-[#111111] p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="font-tile text-[10px] font-bold uppercase tracking-[0.2em] text-[#F52D45]">
            Audio Memo
          </span>
          <h2 id="voice-note-heading" className="mt-1 font-editorial text-2xl text-[#FFF3D9]">
            Voice Note
          </h2>
        </div>
        <div className="flex h-9 w-9 items-center justify-center rounded-2xl border border-[#2A2A2A] bg-[#171717] text-[#F52D45]">
          <Mic className="h-4 w-4" aria-hidden="true" />
        </div>
      </div>

      <RecordingControls
        isRecording={isRecording}
        elapsedSeconds={elapsedSeconds}
        hasPreview={Boolean(previewUrl)}
        uploading={uploading}
        uploadProgress={uploadProgress}
        levels={levels}
        onStart={() => void handleStart()}
        onStop={handleStop}
        onDiscard={handleDiscard}
        onSave={() => void handleSave()}
      />

      {previewUrl && (
        <div className="rounded-2xl border border-[#242424] bg-[#0B0B0B] p-3">
          <p className="mb-2 font-tile text-[10px] font-bold uppercase tracking-[0.16em] text-[#A39E93]">
            Preview Recording
          </p>
          <audio controls src={previewUrl} className="w-full h-9" />
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-xl border border-[#F52D45]/40 bg-[#F52D45]/10 px-3 py-2 text-xs text-[#ffb3bc]">
          {error}
        </p>
      )}

      {savedAudio.length > 0 && (
        <div className="space-y-2 border-t border-[#1E1E1E] pt-3">
          <span className="font-tile text-[10px] font-bold uppercase tracking-[0.16em] text-[#A39E93]">
            Saved Today ({savedAudio.length})
          </span>
          <ul className="space-y-2">
            {savedAudio.slice(0, 2).map((item) => (
              <li
                key={item.id}
                className="rounded-2xl border border-[#202020] bg-[#0B0B0B] p-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[#FFF3D9]">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#F52D45]" aria-hidden="true" />
                    <span className="truncate">{item.originalFilename}</span>
                  </span>
                  <span className="font-mono text-[10px] text-[#7D786E] shrink-0">
                    {formatMediaBytes(item.fileSize)}
                  </span>
                </div>
                <audio controls preload="metadata" src={buildApiUrl(`/api/media/${item.id}/file`)} className="w-full h-8" />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
