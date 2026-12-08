/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, Modality } from "../genaiProxy";
import { Play, Square, Loader2, Volume2, AlertCircle, ChevronDown, Download } from 'lucide-react';
import { Voice } from '../types';
import AudioVisualizer from './AudioVisualizer';
import { buildPlayableAudioFromGemini, downloadAudioBlob } from '../utils/audioUtils';

interface AiTtsPreviewProps {
  text: string;
  voices: Voice[];
  ttsModel?: string;
  onSelectVoiceForStudio?: (voiceName: string) => void;
}

const AiTtsPreview: React.FC<AiTtsPreviewProps> = ({
  text,
  voices,
  ttsModel = 'gemini-2.5-flash-preview-tts',
  onSelectVoiceForStudio,
}) => {
  const [selectedVoiceName, setSelectedVoiceName] = useState(voices[0]?.name || '');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedBlob, setGeneratedBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, []);

  useEffect(() => {
    if (voices.length > 0 && !voices.find(v => v.name === selectedVoiceName)) {
      setSelectedVoiceName(voices[0].name);
    }
  }, [voices, selectedVoiceName]);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (isMountedRef.current) {
      setIsPlaying(false);
    }
  };

  const handlePlay = async (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (isLoading) return;

    if (isPlaying) {
      stopAudio();
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const ai = new GoogleGenAI({ apiKey: "server-side" });
      const response = await ai.models.generateContent({
        model: ttsModel,
        exactModel: true,
        contents: { parts: [{ text }] },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: selectedVoiceName } },
          },
        },
      });

      if (!isMountedRef.current) return;

      const parts = response.candidates?.[0]?.content?.parts || [];
      const audioPart = parts.find((p: any) => p?.inlineData?.data);
      const audioData = audioPart?.inlineData?.data;
      const mimeType = audioPart?.inlineData?.mimeType;
      if (!audioData) throw new Error("No audio data received from API");

      const playable = buildPlayableAudioFromGemini(audioData, mimeType);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      setGeneratedBlob(playable.blob);
      setAudioUrl(playable.url);

      if (audioRef.current) {
        audioRef.current.src = playable.url;
        await audioRef.current.play();
        if (isMountedRef.current) setIsPlaying(true);
      }
    } catch (err: any) {
      console.error("TTS Error:", err);
      if (isMountedRef.current) setError(err?.message || "Failed to generate speech. Please try again.");
    } finally {
      if (isMountedRef.current) setIsLoading(false);
    }
  };

  return (
    <div className="w-full bg-zinc-50 dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-700 overflow-hidden">
        <audio ref={audioRef} onEnded={() => setIsPlaying(false)} preload="none" />

        {/* Header / Controls */}
        <div className="p-4 flex flex-wrap gap-3 items-center justify-between bg-white dark:bg-zinc-800 border-b border-zinc-100 dark:border-zinc-700">
            
            {/* Voice Selector */}
            <div className="relative group w-full sm:w-auto">
                <select
                    value={selectedVoiceName}
                    onChange={(e) => {
                      setSelectedVoiceName(e.target.value);
                      setGeneratedBlob(null);
                    }}
                    className="appearance-none w-full sm:w-48 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 py-2 pl-3 pr-10 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-zinc-200 dark:focus:ring-zinc-600 cursor-pointer transition-all hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    disabled={isLoading || isPlaying}
                >
                    {voices.map(voice => (
                        <option key={voice.name} value={voice.name}>
                            {voice.name} ({voice.analysis.gender})
                        </option>
                    ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-zinc-400">
                    <ChevronDown size={14} />
                </div>
            </div>

            <div className="flex items-center gap-2">
              {generatedBlob && (
                <button
                  type="button"
                  onClick={() => downloadAudioBlob(generatedBlob, `${selectedVoiceName}-casting-preview`)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-zinc-100 dark:bg-zinc-700 text-zinc-800 dark:text-white text-xs font-semibold hover:bg-zinc-200 dark:hover:bg-zinc-600 transition-colors"
                  title="Download WAV"
                >
                  <Download size={14} />
                  <span>WAV</span>
                </button>
              )}

              {onSelectVoiceForStudio && (
                <button
                  type="button"
                  onClick={() => onSelectVoiceForStudio(selectedVoiceName)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-full border border-indigo-200 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-xs font-semibold hover:bg-indigo-100 transition-colors"
                >
                  Use in Studio
                </button>
              )}

              {/* Play Button */}
              <button
                  onClick={handlePlay}
                  disabled={isLoading}
                  className={`flex items-center gap-2 px-5 py-2 rounded-full text-sm font-medium transition-all duration-300 transform active:scale-95 ${
                      isPlaying 
                      ? 'bg-zinc-100 dark:bg-zinc-700 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-600 hover:bg-zinc-200 dark:hover:bg-zinc-600' 
                      : 'bg-zinc-900 dark:bg-indigo-600 text-white hover:bg-zinc-800 dark:hover:bg-indigo-500 shadow-md'
                  } ${isLoading ? 'cursor-not-allowed opacity-70' : ''}`}
              >
                  {isLoading ? (
                      <Loader2 size={16} className="animate-spin" />
                  ) : isPlaying ? (
                      <Square size={16} className="fill-current" />
                  ) : (
                      <Play size={16} className="fill-current" />
                  )}
                  <span>{isLoading ? 'Generating...' : isPlaying ? 'Stop' : 'Listen'}</span>
              </button>
            </div>
        </div>

        {/* Visualizer Area */}
        <div 
            className={`h-24 relative flex items-center justify-center bg-zinc-50 dark:bg-zinc-900 overflow-hidden group ${isLoading ? 'cursor-not-allowed' : 'cursor-pointer'}`} 
            onClick={handlePlay}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if(e.key === 'Enter' || e.key === ' ') handlePlay(); }}
            aria-label={isPlaying ? "Stop audio preview" : "Play audio preview"}
        >
             <div className="absolute inset-0 opacity-[0.05] dark:opacity-[0.1]" style={{ backgroundImage: 'radial-gradient(currentColor 1px, transparent 1px)', backgroundSize: '8px 8px' }}></div>
            
             <div className="w-full h-full absolute inset-0 flex items-center justify-center pointer-events-none">
                 {isPlaying ? (
                     <div className="w-full h-full opacity-80">
                         <AudioVisualizer isPlaying={true} color={document.documentElement.classList.contains('dark') ? '#a5b4fc' : '#18181b'} />
                     </div>
                 ) : (
                     <div className="flex flex-col items-center gap-2 text-zinc-300 dark:text-zinc-600">
                         <Volume2 size={24} />
                         <span className="text-xs font-medium">Click to synthesize &amp; preview audio</span>
                     </div>
                 )}
             </div>

             {error && (
                 <div className="absolute inset-0 bg-zinc-50 dark:bg-zinc-900 flex items-center justify-center text-red-500 dark:text-red-400 gap-2 text-xs px-4 text-center z-20">
                     <AlertCircle size={16} className="shrink-0" />
                     <span>{error}</span>
                 </div>
             )}
        </div>
    </div>
  );
};

export default AiTtsPreview;