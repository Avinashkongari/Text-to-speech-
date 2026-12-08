/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, Download, Volume2, RotateCcw, Sparkles, Clock } from 'lucide-react';
import { GeneratedAudioTake } from '../types';
import { downloadAudioBlob, formatDuration, formatFileSize } from '../utils/audioUtils';

interface WaveformPlayerProps {
  take: GeneratedAudioTake;
  autoPlay?: boolean;
  compact?: boolean;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5];

const WaveformPlayer: React.FC<WaveformPlayerProps> = ({ take, autoPlay = false, compact = false }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(take.durationSec || 0);
  const [playbackRate, setPlaybackRate] = useState(1);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(take.durationSec || 0);
    audio.playbackRate = playbackRate;

    if (autoPlay) {
      audio.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    }
  }, [take.id, take.audioUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().then(() => setIsPlaying(true)).catch(console.error);
    }
  };

  const handleRestart = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = 0;
    setCurrentTime(0);
    audio.play().then(() => setIsPlaying(true)).catch(console.error);
  };

  const handleSeek = (ratio: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const total = audio.duration && Number.isFinite(audio.duration) ? audio.duration : duration;
    if (total > 0) {
      const target = Math.max(0, Math.min(total, ratio * total));
      audio.currentTime = target;
      setCurrentTime(target);
    }
  };

  const handleDownload = () => {
    const namePart = take.clonedProfileName || take.voiceName;
    downloadAudioBlob(take.blob, `${namePart}-${take.emotionLabel}-${take.id.slice(-4)}`);
  };

  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;
  const peaks = take.waveformPeaks.length > 0 ? take.waveformPeaks : Array.from({ length: 48 }, () => 0.35);

  return (
    <div
      className={`rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm transition-all ${
        compact ? 'p-3.5' : 'p-5'
      }`}
    >
      <audio
        ref={audioRef}
        src={take.audioUrl}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (d && Number.isFinite(d)) setDuration(d);
        }}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
        preload="metadata"
      />

      {/* Top Metadata Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/60">
            <Volume2 size={12} />
            {take.isMultiSpeaker
              ? take.speakerSummary || 'Multi-Speaker'
              : take.clonedProfileName
                ? `${take.clonedProfileName} (${take.voiceName})`
                : take.voiceName}
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
            <Sparkles size={10} />
            {take.emotionLabel}
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400">
            {take.ttsModel}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!compact && (
            <div className="flex items-center bg-zinc-100 dark:bg-zinc-800 rounded-lg p-0.5">
              {SPEED_OPTIONS.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setPlaybackRate(rate)}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded-md transition-colors ${
                    playbackRate === rate
                      ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-zinc-900 dark:bg-indigo-600 hover:bg-zinc-800 dark:hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition-all active:scale-95"
            title="Download WAV audio"
          >
            <Download size={13} />
            <span>Download WAV</span>
            <span className="hidden sm:inline text-[10px] opacity-75">({formatFileSize(take.sizeBytes)})</span>
          </button>
        </div>
      </div>

      {/* Main Transport + Interactive Waveform */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={togglePlay}
          className="h-11 w-11 shrink-0 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center shadow-md shadow-indigo-500/20 transition-transform active:scale-95"
          aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
        >
          {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="ml-0.5" />}
        </button>

        {!compact && (
          <button
            type="button"
            onClick={handleRestart}
            className="h-8 w-8 shrink-0 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 flex items-center justify-center transition-colors"
            title="Restart"
            aria-label="Restart audio"
          >
            <RotateCcw size={14} />
          </button>
        )}

        {/* Clickable Waveform Scrubber */}
        <div
          className="flex-1 h-12 flex items-center gap-[2px] cursor-pointer select-none px-2 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-100 dark:border-zinc-800/80"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = (e.clientX - rect.left) / rect.width;
            handleSeek(ratio);
          }}
          role="slider"
          aria-label="Seek audio position"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(currentTime)}
          tabIndex={0}
        >
          {peaks.map((peak, idx) => {
            const barRatio = idx / peaks.length;
            const isActive = barRatio <= progress;
            const heightPct = Math.max(14, Math.round(peak * 86));
            return (
              <div
                key={idx}
                className={`flex-1 rounded-full transition-colors duration-100 ${
                  isActive
                    ? 'bg-indigo-600 dark:bg-indigo-400'
                    : 'bg-zinc-300 dark:bg-zinc-700 hover:bg-indigo-300 dark:hover:bg-indigo-600'
                }`}
                style={{ height: `${heightPct}%` }}
              />
            );
          })}
        </div>

        {/* Duration */}
        <div className="shrink-0 text-right font-mono text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
          <Clock size={12} className="hidden sm:inline opacity-60" />
          <span>{formatDuration(currentTime)}</span>
          <span className="opacity-40">/</span>
          <span>{formatDuration(duration)}</span>
        </div>
      </div>

      {/* Script Preview */}
      {!compact && (
        <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 leading-relaxed border-t border-zinc-100 dark:border-zinc-800/80 pt-2.5">
          {take.text}
        </p>
      )}
    </div>
  );
};

export default WaveformPlayer;
