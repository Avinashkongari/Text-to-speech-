/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Play,
  Square,
  Loader2,
  Wand2,
  ClipboardPaste,
  Trash2,
  Sliders,
  Users,
  User,
  Languages,
  AlertCircle,
  Check,
  ChevronRight,
  Fingerprint,
  History,
  Cpu,
  Volume2,
  Search,
} from 'lucide-react';
import { GoogleGenAI, Modality, Type } from '../genaiProxy';
import {
  ClonedVoiceProfile,
  GeneratedAudioTake,
  LanguageMode,
  ModelConfig,
  PacingMode,
  ScriptAnalysisResult,
  Voice,
} from '../types';
import {
  EMOTION_PRESETS,
  EXPRESSIVE_CUE_CHIPS,
  LANGUAGE_MODES,
  PACING_DIRECTIVES,
  SAMPLE_SCRIPTS,
  buildTtsPrompt,
} from '../utils/studioPresets';
import { buildPlayableAudioFromGemini } from '../utils/audioUtils';
import WaveformPlayer from './WaveformPlayer';

interface SpeechStudioProps {
  voices: Voice[];
  selectedVoiceName: string;
  onSelectVoiceName: (name: string) => void;
  clonedProfiles: ClonedVoiceProfile[];
  activeClonedProfileId: string | null;
  onSelectClonedProfileId: (id: string | null) => void;
  modelConfig: ModelConfig;
  onOpenModelSettings: () => void;
  onOpenVoiceLibrary: () => void;
  onOpenVoiceCloneLab: () => void;
  takes: GeneratedAudioTake[];
  onAddTake: (take: GeneratedAudioTake) => void;
  onDeleteTake: (id: string) => void;
}

const SpeechStudio: React.FC<SpeechStudioProps> = ({
  voices,
  selectedVoiceName,
  onSelectVoiceName,
  clonedProfiles,
  activeClonedProfileId,
  onSelectClonedProfileId,
  modelConfig,
  onOpenModelSettings,
  onOpenVoiceLibrary,
  onOpenVoiceCloneLab,
  takes,
  onAddTake,
  onDeleteTake,
}) => {
  const [script, setScript] = useState<string>(SAMPLE_SCRIPTS[0].text);
  const [languageMode, setLanguageMode] = useState<LanguageMode>('hinglish');
  const [emotionId, setEmotionId] = useState<string>('storyteller');
  const [pacing, setPacing] = useState<PacingMode>('natural');
  const [expressiveness, setExpressiveness] = useState<number>(78);
  const [directorNotes, setDirectorNotes] = useState<string>('');

  // Multi-speaker mode
  const [isMultiSpeaker, setIsMultiSpeaker] = useState<boolean>(false);
  const [speaker1Name, setSpeaker1Name] = useState<string>('Aarav');
  const [speaker1Voice, setSpeaker1Voice] = useState<string>('Puck');
  const [speaker2Name, setSpeaker2Name] = useState<string>('Priya');
  const [speaker2Voice, setSpeaker2Voice] = useState<string>('Sulafat');

  // Voice picker search & quick audition
  const [voiceSearch, setVoiceSearch] = useState<string>('');
  const [auditioningVoice, setAuditioningVoice] = useState<string | null>(null);
  const auditionAudioRef = useRef<HTMLAudioElement | null>(null);

  // Script analysis state
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisResult, setAnalysisResult] = useState<ScriptAnalysisResult | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [appliedEnhanced, setAppliedEnhanced] = useState<boolean>(false);

  // TTS Generation state
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [activeTakeId, setActiveTakeId] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activeEmotion = useMemo(
    () => EMOTION_PRESETS.find((e) => e.id === emotionId) || EMOTION_PRESETS[0],
    [emotionId]
  );

  const activeClonedProfile = useMemo(
    () => clonedProfiles.find((p) => p.id === activeClonedProfileId) || null,
    [clonedProfiles, activeClonedProfileId]
  );

  const effectiveVoiceName = activeClonedProfile ? activeClonedProfile.baseVoiceName : selectedVoiceName;
  const selectedVoiceObj = useMemo(
    () => voices.find((v) => v.name === effectiveVoiceName) || voices[0],
    [voices, effectiveVoiceName]
  );

  const filteredVoices = useMemo(() => {
    const q = voiceSearch.trim().toLowerCase();
    if (!q) return voices;
    return voices.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.analysis.gender.toLowerCase().includes(q) ||
        v.pitch.toLowerCase().includes(q) ||
        v.characteristics.some((c) => c.toLowerCase().includes(q)) ||
        v.analysis.characteristics.some((c) => c.toLowerCase().includes(q))
    );
  }, [voices, voiceSearch]);

  const activeTake = useMemo(() => {
    if (activeTakeId) {
      const found = takes.find((t) => t.id === activeTakeId);
      if (found) return found;
    }
    return takes[0] || null;
  }, [takes, activeTakeId]);

  const wordCount = useMemo(() => {
    const trimmed = script.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [script]);

  const estimatedSeconds = Math.max(1, Math.round(wordCount / 2.4));

  const stopAudition = () => {
    if (auditionAudioRef.current) {
      auditionAudioRef.current.pause();
      auditionAudioRef.current.currentTime = 0;
    }
    setAuditioningVoice(null);
  };

  const toggleAudition = (voice: Voice) => {
    if (auditioningVoice === voice.name) {
      stopAudition();
      return;
    }
    if (auditionAudioRef.current) {
      auditionAudioRef.current.src = voice.audioSampleUrl;
      auditionAudioRef.current.play().catch(console.error);
      setAuditioningVoice(voice.name);
    }
  };

  const insertCueAtCursor = (tag: string) => {
    const el = textareaRef.current;
    if (!el) {
      setScript((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}${tag} `);
      return;
    }
    const start = el.selectionStart ?? script.length;
    const end = el.selectionEnd ?? script.length;
    const before = script.slice(0, start);
    const after = script.slice(end);
    const prefix = before.length > 0 && !before.endsWith(' ') && !before.endsWith('\n') ? ' ' : '';
    const suffix = after.length > 0 && !after.startsWith(' ') ? ' ' : ' ';
    const next = `${before}${prefix}${tag}${suffix}${after}`;
    setScript(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + prefix.length + tag.length + suffix.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setScript(text);
    } catch {
      textareaRef.current?.focus();
    }
  };

  const handleLoadSample = (sample: (typeof SAMPLE_SCRIPTS)[number]) => {
    setScript(sample.text);
    setLanguageMode(sample.language);
    setEmotionId(sample.emotionId);
    setAnalysisResult(null);
    setAppliedEnhanced(false);
    if (sample.isMultiSpeaker) {
      setIsMultiSpeaker(true);
      if (sample.speaker1Name) setSpeaker1Name(sample.speaker1Name);
      if (sample.speaker2Name) setSpeaker2Name(sample.speaker2Name);
    } else {
      setIsMultiSpeaker(false);
      onSelectClonedProfileId(null);
      onSelectVoiceName(sample.recommendedVoice);
    }
  };

  const handleAnalyzeScript = async () => {
    if (!script.trim() || isAnalyzing) return;
    setIsAnalyzing(true);
    setAnalysisError(null);
    setAppliedEnhanced(false);

    try {
      const ai = new GoogleGenAI({ apiKey: 'server-side' });
      const voiceSummary = voices.map((v) => ({
        name: v.name,
        gender: v.analysis.gender,
        pitch: v.analysis.pitch,
        traits: v.analysis.characteristics.slice(0, 4),
      }));
      const emotionIds = EMOTION_PRESETS.map((e) => `${e.id} (${e.label})`).join(', ');

      const prompt = `You are an elite Hindi, Hinglish, and English voiceover casting director and ElevenLabs-style emotional speech director.

Analyze the user's script below and design the most realistic, human, expressive vocal direction for Gemini TTS.

Available Gemini Voices:
${JSON.stringify(voiceSummary)}

Available Emotion Preset IDs:
${emotionIds}

Available Pacing Modes: slow, natural, brisk, fast

User Script:
"""
${script.trim()}
"""

Instructions:
1. Detect the exact language style (e.g. "Hindi (Devanagari)", "Hinglish (Hindi + English)", "Indian English", "Mixed Hindi & English").
2. Identify the overall emotional mood and pick the best matching recommendedEmotionId from the Available Emotion Preset IDs list.
3. Pick the single best recommendedVoiceName (must match an exact name from Available Gemini Voices) plus 2 alternativeVoices.
4. Write concise, practical directorNotes (2-3 sentences) detailing Indian/Hindi/Hinglish pronunciation nuance, vocal warmth, breaths, emphasis, and emotional pacing.
5. Produce enhancedScript: keep the user's original words and language (Hindi/Hinglish/English) intact — do NOT translate it — but add subtle, tasteful ElevenLabs-style stage cues like [warmly], [softly], [dramatic pause], [excited], [sighs], [laughs softly], [whispering] and natural punctuation (...) where it elevates realism.
6. Break down 2 to 4 key emotional beats in segmentEmotions with short excerpts, emotion tag, and deliveryTip.`;

      const response = await ai.models.generateContent({
        model: modelConfig.analysisModel || 'gemini-3-flash-preview',
        exactModel: modelConfig.useCustomAnalysisModel,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedLanguage: { type: Type.STRING },
              overallMood: { type: Type.STRING },
              recommendedEmotionId: { type: Type.STRING },
              recommendedVoiceName: { type: Type.STRING },
              alternativeVoices: { type: Type.ARRAY, items: { type: Type.STRING } },
              recommendedPacing: { type: Type.STRING },
              directorNotes: { type: Type.STRING },
              enhancedScript: { type: Type.STRING },
              segmentEmotions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    excerpt: { type: Type.STRING },
                    emotion: { type: Type.STRING },
                    deliveryTip: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const parsed: ScriptAnalysisResult = JSON.parse(response.text || '{}');
      if (!parsed.detectedLanguage) {
        throw new Error('Could not parse script analysis response.');
      }

      // Normalize recommended values against known lists
      const validEmotion = EMOTION_PRESETS.find((e) => e.id === parsed.recommendedEmotionId)?.id || 'natural';
      const validVoice = voices.find((v) => v.name === parsed.recommendedVoiceName)?.name || voices[0].name;
      const validPacing: PacingMode = (['slow', 'natural', 'brisk', 'fast'] as PacingMode[]).includes(
        parsed.recommendedPacing as PacingMode
      )
        ? (parsed.recommendedPacing as PacingMode)
        : 'natural';

      const normalized: ScriptAnalysisResult = {
        ...parsed,
        recommendedEmotionId: validEmotion,
        recommendedVoiceName: validVoice,
        recommendedPacing: validPacing,
        alternativeVoices: (parsed.alternativeVoices || []).filter((n) => voices.some((v) => v.name === n)),
        segmentEmotions: Array.isArray(parsed.segmentEmotions) ? parsed.segmentEmotions : [],
      };

      setAnalysisResult(normalized);

      // Automatically apply emotion, pacing, director notes, and language hint for smooth workflow
      setEmotionId(normalized.recommendedEmotionId);
      setPacing(normalized.recommendedPacing);
      setDirectorNotes(normalized.directorNotes);
      if (!activeClonedProfile && !isMultiSpeaker) {
        onSelectVoiceName(normalized.recommendedVoiceName);
      }
      const lowerLang = normalized.detectedLanguage.toLowerCase();
      if (lowerLang.includes('hinglish')) setLanguageMode('hinglish');
      else if (lowerLang.includes('hindi')) setLanguageMode('hindi');
      else if (lowerLang.includes('indian')) setLanguageMode('english-in');
    } catch (err: any) {
      console.error('Script Analysis Error:', err);
      setAnalysisError(err?.message || 'Script analysis failed. Check your Gemini model selection and try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleGenerateSpeech = async () => {
    if (!script.trim() || isGenerating) return;
    stopAudition();
    setIsGenerating(true);
    setGenerationError(null);

    try {
      const ai = new GoogleGenAI({ apiKey: 'server-side' });
      const ttsModel = modelConfig.ttsModel.trim() || 'gemini-2.5-flash-preview-tts';

      const fullPrompt = buildTtsPrompt({
        script,
        languageMode,
        emotion: activeEmotion,
        pacing,
        expressiveness,
        directorNotes,
        clonedProfile: isMultiSpeaker ? null : activeClonedProfile,
        isMultiSpeaker,
        speaker1Name,
        speaker2Name,
      });

      const speechConfig = isMultiSpeaker
        ? {
            multiSpeakerVoiceConfig: {
              speakerVoiceConfigs: [
                {
                  speaker: speaker1Name.trim() || 'Speaker 1',
                  voiceConfig: { prebuiltVoiceConfig: { voiceName: speaker1Voice } },
                },
                {
                  speaker: speaker2Name.trim() || 'Speaker 2',
                  voiceConfig: { prebuiltVoiceConfig: { voiceName: speaker2Voice } },
                },
              ],
            },
          }
        : {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: effectiveVoiceName,
              },
            },
          };

      const response = await ai.models.generateContent({
        model: ttsModel,
        exactModel: true,
        contents: [{ parts: [{ text: fullPrompt }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig,
        },
      });

      const parts = response?.candidates?.[0]?.content?.parts || [];
      const audioPart = parts.find((p: any) => p?.inlineData?.data);
      const audioData: string | undefined = audioPart?.inlineData?.data;
      const mimeType: string | undefined = audioPart?.inlineData?.mimeType;

      if (!audioData) {
        throw new Error(
          'No audio was returned by the model. Ensure your selected TTS model supports audio output (e.g. gemini-2.5-flash-preview-tts or gemini-2.5-pro-preview-tts).'
        );
      }

      const playable = buildPlayableAudioFromGemini(audioData, mimeType);
      const newTake: GeneratedAudioTake = {
        id: `take_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        text: script.trim(),
        voiceName: isMultiSpeaker ? `${speaker1Voice} + ${speaker2Voice}` : effectiveVoiceName,
        clonedProfileName: !isMultiSpeaker && activeClonedProfile ? activeClonedProfile.name : undefined,
        emotionLabel: activeEmotion.label,
        languageMode,
        ttsModel,
        audioUrl: playable.url,
        blob: playable.blob,
        durationSec: playable.durationSec,
        sizeBytes: playable.sizeBytes,
        waveformPeaks: playable.waveformPeaks,
        isMultiSpeaker,
        speakerSummary: isMultiSpeaker
          ? `${speaker1Name} (${speaker1Voice}) & ${speaker2Name} (${speaker2Voice})`
          : undefined,
      };

      onAddTake(newTake);
      setActiveTakeId(newTake.id);
    } catch (err: any) {
      console.error('TTS Generation Error:', err);
      setGenerationError(
        err?.message || 'Failed to generate speech. Try switching between Gemini 2.5 Flash TTS and 2.5 Pro TTS.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="w-full h-full overflow-y-auto custom-scrollbar">
      <audio ref={auditionAudioRef} onEnded={() => setAuditioningVoice(null)} preload="none" />

      <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT / MAIN WORKSPACE: Script Input, AI Analysis, Audio Output, History */}
          <div className="lg:col-span-8 space-y-5">
            {/* Quick Samples & Mode Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mr-1 shrink-0">
                  Presets:
                </span>
                {SAMPLE_SCRIPTS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleLoadSample(sample)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-indigo-400 dark:hover:border-indigo-600 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors shrink-0 shadow-xs"
                  >
                    <span>{sample.title}</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400">
                      {sample.badge}
                    </span>
                  </button>
                ))}
              </div>

              {/* Single vs Multi-Speaker Switch */}
              <div className="inline-flex items-center p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsMultiSpeaker(false)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                    !isMultiSpeaker
                      ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  <User size={13} />
                  <span>Single Voice</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsMultiSpeaker(true)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                    isMultiSpeaker
                      ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  <Users size={13} />
                  <span>2-Speaker Dialogue</span>
                </button>
              </div>
            </div>

            {/* Main Script Editor Card */}
            <div className="rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm overflow-hidden">
              {/* Editor Top Toolbar */}
              <div className="px-5 py-3 border-b border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 bg-zinc-50/60 dark:bg-zinc-950/30">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                    Insert Cue:
                  </span>
                  {EXPRESSIVE_CUE_CHIPS.map((cue) => (
                    <button
                      key={cue.tag}
                      type="button"
                      onClick={() => insertCueAtCursor(cue.tag)}
                      className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors"
                    >
                      {cue.tag}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handlePasteFromClipboard}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition-colors"
                    title="Paste text from clipboard"
                  >
                    <ClipboardPaste size={13} />
                    <span>Paste</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScript('');
                      setAnalysisResult(null);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-zinc-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                    title="Clear script"
                  >
                    <Trash2 size={13} />
                    <span>Clear</span>
                  </button>
                </div>
              </div>

              {/* Textarea */}
              <div className="p-5">
                {isMultiSpeaker && (
                  <div className="mb-3 px-3.5 py-2 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/50 text-xs text-indigo-800 dark:text-indigo-200">
                    Format dialogue lines with speaker names matching the panel on the right, e.g.{' '}
                    <span className="font-mono font-semibold">{speaker1Name}:</span> and{' '}
                    <span className="font-mono font-semibold">{speaker2Name}:</span>
                  </div>
                )}
                <textarea
                  ref={textareaRef}
                  value={script}
                  onChange={(e) => setScript(e.target.value)}
                  rows={7}
                  placeholder="Paste your Hindi (हिन्दी), Hinglish, or English script here...&#10;&#10;Example: Namaste dosto! [warmly] Aaj hum ek bahut hi khaas kahani sunne ja rahe hain..."
                  className="w-full bg-transparent text-base sm:text-lg leading-relaxed text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-600 focus:outline-none resize-y min-h-[168px]"
                />
              </div>

              {/* Editor Bottom Action Bar */}
              <div className="px-5 py-3.5 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950/30 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                  <span>{script.length.toLocaleString()} chars</span>
                  <span>•</span>
                  <span>{wordCount} words</span>
                  <span>•</span>
                  <span>~{estimatedSeconds}s est.</span>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleAnalyzeScript}
                    disabled={isAnalyzing || !script.trim()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 hover:border-purple-400 dark:hover:border-purple-500 text-zinc-800 dark:text-zinc-100 text-xs sm:text-sm font-semibold shadow-xs transition-all disabled:opacity-50"
                  >
                    {isAnalyzing ? (
                      <Loader2 size={15} className="animate-spin text-purple-600" />
                    ) : (
                      <Wand2 size={15} className="text-purple-600 dark:text-purple-400" />
                    )}
                    <span>{isAnalyzing ? 'Analyzing Script...' : 'Analyze Script & Emotions'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleGenerateSpeech}
                    disabled={isGenerating || !script.trim()}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-zinc-900 dark:bg-indigo-600 hover:bg-indigo-600 dark:hover:bg-indigo-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold shadow-lg shadow-indigo-500/20 transition-all active:scale-95"
                  >
                    {isGenerating ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Sparkles size={16} />
                    )}
                    <span>{isGenerating ? 'Synthesizing Voice...' : 'Generate Speech'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Error Alerts */}
            {(analysisError || generationError) && (
              <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/60 flex items-start gap-3 text-sm text-red-700 dark:text-red-300">
                <AlertCircle size={18} className="shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-semibold">Something went wrong</p>
                  <p className="text-xs mt-0.5 opacity-90">{generationError || analysisError}</p>
                </div>
              </div>
            )}

            {/* AI Script Emotion Analysis Result Card */}
            {analysisResult && (
              <div className="rounded-3xl bg-gradient-to-br from-purple-50/70 via-white to-indigo-50/50 dark:from-purple-950/20 dark:via-zinc-900 dark:to-indigo-950/20 border border-purple-200/80 dark:border-purple-800/50 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center">
                      <Wand2 size={15} />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                        AI Script Emotion & Direction Applied
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Detected <span className="font-semibold text-zinc-800 dark:text-zinc-200">{analysisResult.detectedLanguage}</span> • Mood: <span className="font-semibold text-purple-700 dark:text-purple-300">{analysisResult.overallMood}</span>
                      </p>
                    </div>
                  </div>

                  {analysisResult.enhancedScript && (
                    <button
                      type="button"
                      onClick={() => {
                        setScript(analysisResult.enhancedScript);
                        setAppliedEnhanced(true);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                        appliedEnhanced
                          ? 'bg-emerald-600 text-white'
                          : 'bg-purple-600 hover:bg-purple-500 text-white shadow-sm'
                      }`}
                    >
                      {appliedEnhanced ? <Check size={13} /> : <Sparkles size={13} />}
                      <span>{appliedEnhanced ? 'Expressive Cues Applied' : 'Apply Expressive Script Cues'}</span>
                    </button>
                  )}
                </div>

                {/* Recommended Voices + Director Notes */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-zinc-900/80 border border-zinc-200/70 dark:border-zinc-800">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                      Recommended Voice Cast
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {[analysisResult.recommendedVoiceName, ...analysisResult.alternativeVoices].map((vName, idx) => (
                        <button
                          key={vName}
                          type="button"
                          onClick={() => {
                            onSelectClonedProfileId(null);
                            onSelectVoiceName(vName);
                          }}
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${
                            effectiveVoiceName === vName && !activeClonedProfile
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border-zinc-200 dark:border-zinc-700 hover:border-indigo-400'
                          }`}
                        >
                          {idx === 0 ? `★ ${vName}` : vName}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-zinc-900/80 border border-zinc-200/70 dark:border-zinc-800">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                      Director&apos;s Performance Notes
                    </p>
                    <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                      {analysisResult.directorNotes}
                    </p>
                  </div>
                </div>

                {/* Beat-by-beat Emotional Breakdown */}
                {analysisResult.segmentEmotions.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Scene / Beat Emotion Breakdown
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {analysisResult.segmentEmotions.map((seg, i) => (
                        <div
                          key={i}
                          className="p-3 rounded-xl bg-white/75 dark:bg-zinc-900/70 border border-zinc-200/60 dark:border-zinc-800 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="font-semibold text-purple-700 dark:text-purple-300">
                              {seg.emotion}
                            </span>
                            <span className="text-[10px] text-zinc-400">Beat {i + 1}</span>
                          </div>
                          <p className="italic text-zinc-700 dark:text-zinc-300 line-clamp-1">
                            &ldquo;{seg.excerpt}&rdquo;
                          </p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
                            {seg.deliveryTip}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Latest Generated Audio Output Player */}
            {activeTake && (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                    <Volume2 size={14} className="text-indigo-500" />
                    <span>Generated Studio Output</span>
                  </h3>
                  <span className="text-[11px] text-zinc-400">{activeTake.createdAt}</span>
                </div>
                <WaveformPlayer take={activeTake} autoPlay={true} />
              </div>
            )}

            {/* Session History / Previous Takes */}
            {takes.length > 1 && (
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                    <History size={14} />
                    <span>Previous Generated Takes ({takes.length})</span>
                  </h3>
                </div>
                <div className="space-y-2.5">
                  {takes.slice(0, 8).map((t) => (
                    <div
                      key={t.id}
                      className={`rounded-2xl transition-all ${
                        activeTake?.id === t.id ? 'ring-2 ring-indigo-500/40' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between px-3 py-1.5">
                        <button
                          type="button"
                          onClick={() => setActiveTakeId(t.id)}
                          className="text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-400 truncate max-w-[70%] text-left"
                        >
                          {t.createdAt} — {t.text}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTake(t.id)}
                          className="text-[11px] text-zinc-400 hover:text-red-500 px-2 py-0.5"
                        >
                          Remove
                        </button>
                      </div>
                      <WaveformPlayer take={t} compact />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT SIDEBAR: Voice Character Selector, Cloned Profiles, Language, Emotions, Pacing, Model */}
          <div className="lg:col-span-4 space-y-5">
            {/* Voice Character & Cloned Profile Card */}
            <div className="rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                  <Volume2 size={16} className="text-indigo-600 dark:text-indigo-400" />
                  <span>{isMultiSpeaker ? 'Dialogue Voices' : 'Voice Character Model'}</span>
                </h3>
                <button
                  type="button"
                  onClick={onOpenVoiceLibrary}
                  className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-0.5"
                >
                  <span>Browse All 30</span>
                  <ChevronRight size={13} />
                </button>
              </div>

              {isMultiSpeaker ? (
                <div className="space-y-3">
                  {/* Speaker 1 */}
                  <div className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/80 dark:border-zinc-800 space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Speaker 1 Name & Voice
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={speaker1Name}
                        onChange={(e) => setSpeaker1Name(e.target.value)}
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-900 dark:text-white"
                      />
                      <select
                        value={speaker1Voice}
                        onChange={(e) => setSpeaker1Voice(e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-900 dark:text-white"
                      >
                        {voices.map((v) => (
                          <option key={v.name} value={v.name}>
                            {v.name} ({v.analysis.gender})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {/* Speaker 2 */}
                  <div className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200/80 dark:border-zinc-800 space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Speaker 2 Name & Voice
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={speaker2Name}
                        onChange={(e) => setSpeaker2Name(e.target.value)}
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-900 dark:text-white"
                      />
                      <select
                        value={speaker2Voice}
                        onChange={(e) => setSpeaker2Voice(e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-900 dark:text-white"
                      >
                        {voices.map((v) => (
                          <option key={v.name} value={v.name}>
                            {v.name} ({v.analysis.gender})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {/* Active Selected Voice Summary */}
                  <div className="p-3.5 rounded-2xl bg-gradient-to-r from-indigo-50/80 to-purple-50/50 dark:from-indigo-950/40 dark:to-purple-950/30 border border-indigo-200/70 dark:border-indigo-800/60 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-zinc-900 dark:text-white truncate">
                          {activeClonedProfile ? activeClonedProfile.name : selectedVoiceObj.name}
                        </span>
                        {activeClonedProfile && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-600 text-white">
                            CLONE
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate mt-0.5">
                        {activeClonedProfile
                          ? `Base: ${activeClonedProfile.baseVoiceName} • ${activeClonedProfile.accent}`
                          : `${selectedVoiceObj.analysis.gender} • ${selectedVoiceObj.pitch} • ${selectedVoiceObj.characteristics.join(', ')}`}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleAudition(selectedVoiceObj)}
                      className="h-9 w-9 shrink-0 rounded-full bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-white flex items-center justify-center hover:border-indigo-500 transition-colors"
                      title="Preview base voice sample"
                    >
                      {auditioningVoice === selectedVoiceObj.name ? (
                        <Square size={13} fill="currentColor" />
                      ) : (
                        <Play size={13} fill="currentColor" className="ml-0.5" />
                      )}
                    </button>
                  </div>

                  {/* Cloned Voice Profiles Quick Selector */}
                  {clonedProfiles.length > 0 ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400 flex items-center gap-1">
                          <Fingerprint size={12} />
                          Your Cloned Voice Styles ({clonedProfiles.length})
                        </span>
                        <button
                          type="button"
                          onClick={onOpenVoiceCloneLab}
                          className="text-[11px] font-medium text-zinc-500 hover:text-purple-600"
                        >
                          + New Clone
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {clonedProfiles.map((profile) => {
                          const isSelected = activeClonedProfileId === profile.id;
                          return (
                            <button
                              key={profile.id}
                              type="button"
                              onClick={() =>
                                onSelectClonedProfileId(isSelected ? null : profile.id)
                              }
                              className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-all ${
                                isSelected
                                  ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                                  : 'bg-purple-50/70 dark:bg-purple-950/30 text-purple-800 dark:text-purple-300 border-purple-200 dark:border-purple-800/60 hover:border-purple-400'
                              }`}
                            >
                              {profile.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenVoiceCloneLab}
                      className="w-full py-2 px-3 rounded-xl border border-dashed border-purple-300 dark:border-purple-800 bg-purple-50/40 dark:bg-purple-950/20 text-xs font-medium text-purple-700 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-950/40 transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Fingerprint size={14} />
                      <span>Clone a Voice Style from Audio Sample</span>
                    </button>
                  )}

                  {/* Searchable Character Voice List */}
                  <div className="space-y-2">
                    <div className="relative">
                      <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                      <input
                        type="text"
                        value={voiceSearch}
                        onChange={(e) => setVoiceSearch(e.target.value)}
                        placeholder="Search 30 voice characters (e.g. Warm, Deep, Female)..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                      />
                    </div>
                    <div className="max-h-44 overflow-y-auto custom-scrollbar space-y-1 pr-1">
                      {filteredVoices.map((voice) => {
                        const isSelected = !activeClonedProfile && selectedVoiceName === voice.name;
                        const isAuditioning = auditioningVoice === voice.name;
                        return (
                          <div
                            key={voice.name}
                            onClick={() => {
                              onSelectClonedProfileId(null);
                              onSelectVoiceName(voice.name);
                            }}
                            className={`px-3 py-2 rounded-xl flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-zinc-900 dark:bg-indigo-600 text-white'
                                : 'hover:bg-zinc-100 dark:hover:bg-zinc-800/70 text-zinc-800 dark:text-zinc-200'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-semibold truncate">{voice.name}</span>
                                <span
                                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                                    isSelected
                                      ? 'bg-white/20 text-white'
                                      : 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
                                  }`}
                                >
                                  {voice.analysis.gender}
                                </span>
                                <span
                                  className={`text-[10px] ${
                                    isSelected ? 'text-white/80' : 'text-zinc-400'
                                  }`}
                                >
                                  {voice.characteristics[0]}
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleAudition(voice);
                              }}
                              className={`h-6 w-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                                isSelected
                                  ? 'bg-white/20 hover:bg-white/30 text-white'
                                  : 'bg-zinc-200/70 dark:bg-zinc-800 hover:bg-indigo-600 hover:text-white text-zinc-600 dark:text-zinc-300'
                              }`}
                              title={`Preview ${voice.name}`}
                            >
                              {isAuditioning ? (
                                <Square size={10} fill="currentColor" />
                              ) : (
                                <Play size={10} fill="currentColor" className="ml-0.5" />
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Language & ElevenLabs-Style Emotion Controls Card */}
            <div className="rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 shadow-sm space-y-5">
              {/* Language Selector */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                  <Languages size={14} className="text-indigo-500" />
                  <span>Language & Accent Delivery</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {LANGUAGE_MODES.map((lang) => (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => setLanguageMode(lang.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                        languageMode === lang.id
                          ? 'bg-zinc-900 dark:bg-indigo-600 text-white border-zinc-900 dark:border-indigo-600 shadow-xs'
                          : 'bg-zinc-50 dark:bg-zinc-800/60 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:border-zinc-300'
                      }`}
                    >
                      {lang.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              {/* Emotion Grid */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                    <Sparkles size={14} className="text-amber-500" />
                    <span>Emotion & Style Preset</span>
                  </label>
                  <span className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                    {activeEmotion.nativeLabel}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {EMOTION_PRESETS.map((preset) => {
                    const selected = emotionId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setEmotionId(preset.id);
                          setPacing(preset.defaultPacing);
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-all ${
                          selected
                            ? 'bg-indigo-50/80 dark:bg-indigo-950/40 border-indigo-500 ring-1 ring-indigo-500/20'
                            : 'bg-zinc-50/50 dark:bg-zinc-800/40 border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold text-zinc-900 dark:text-white truncate">
                            {preset.label}
                          </span>
                        </div>
                        <p className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                          {preset.nativeLabel} • {preset.defaultPacing}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Pacing & Expressiveness */}
              <div className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                    <Sliders size={13} className="text-zinc-500" />
                    <span>Speaking Pace</span>
                  </label>
                  <div className="grid grid-cols-4 gap-1 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl">
                    {(['slow', 'natural', 'brisk', 'fast'] as PacingMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setPacing(mode)}
                        className={`py-1.5 rounded-lg text-[11px] font-semibold capitalize transition-all ${
                          pacing === mode
                            ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-xs'
                            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                      Emotion Intensity
                    </span>
                    <span className="font-mono text-indigo-600 dark:text-indigo-400 font-semibold">
                      {expressiveness}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={expressiveness}
                    onChange={(e) => setExpressiveness(Number(e.target.value))}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-zinc-400">
                    <span>Steady / Stable</span>
                    <span>Highly Expressive</span>
                  </div>
                </div>

                {/* Custom Director Notes */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Custom Emotion / Accent Notes (Optional)
                  </label>
                  <textarea
                    value={directorNotes}
                    onChange={(e) => setDirectorNotes(e.target.value)}
                    rows={2}
                    placeholder="e.g. Speak like a warm Mumbai radio jockey, soft chuckle at the end..."
                    className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-none"
                  />
                </div>
              </div>

              {/* Active Model Summary Footer */}
              <button
                type="button"
                onClick={onOpenModelSettings}
                className="w-full p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800 hover:border-indigo-400 transition-colors flex items-center justify-between text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Cpu size={15} className="text-indigo-500 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Active Gemini TTS Model
                    </p>
                    <p className="text-xs font-mono font-semibold text-zinc-900 dark:text-white truncate">
                      {modelConfig.ttsModel}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 shrink-0">
                  Change
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SpeechStudio;
