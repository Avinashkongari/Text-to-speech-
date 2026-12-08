/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Fingerprint,
  Mic,
  Square,
  Upload,
  Sparkles,
  Loader2,
  Trash2,
  ArrowRight,
  AlertCircle,
  Info,
  Volume2,
  FileAudio,
  CheckCircle2,
} from 'lucide-react';
import { GoogleGenAI, Modality, Type } from '../genaiProxy';
import { ClonedVoiceProfile, GeneratedAudioTake, ModelConfig, Voice } from '../types';
import { blobToBase64, buildPlayableAudioFromGemini, formatDuration } from '../utils/audioUtils';
import WaveformPlayer from './WaveformPlayer';

interface VoiceCloneLabProps {
  voices: Voice[];
  clonedProfiles: ClonedVoiceProfile[];
  onSaveProfile: (profile: ClonedVoiceProfile) => void;
  onDeleteProfile: (id: string) => void;
  onUseProfileInStudio: (profileId: string) => void;
  modelConfig: ModelConfig;
}

const VoiceCloneLab: React.FC<VoiceCloneLabProps> = ({
  voices,
  clonedProfiles,
  onSaveProfile,
  onDeleteProfile,
  onUseProfileInStudio,
  modelConfig,
}) => {
  const [profileName, setProfileName] = useState('');
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [audioSourceLabel, setAudioSourceLabel] = useState<string>('');
  const [audioMimeType, setAudioMimeType] = useState<string>('audio/webm');

  // Microphone recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Analysis state
  const [isProfiling, setIsProfiling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Quick Test Cloned Voice state
  const [testingProfileId, setTestingProfileId] = useState<string | null>(null);
  const [testScript, setTestScript] = useState(
    'Namaste! Ye meri cloned voice style ka test hai — dekhiye Hindi aur Hinglish mein tone aur emotion kitna natural lag raha hai.'
  );
  const [testTake, setTestTake] = useState<GeneratedAudioTake | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    };
  }, []);

  const setReferenceAudio = (blob: Blob, label: string, mime: string) => {
    if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    const url = URL.createObjectURL(blob);
    setAudioBlob(blob);
    setAudioPreviewUrl(url);
    setAudioSourceLabel(label);
    setAudioMimeType(mime || blob.type || 'audio/wav');
    setError(null);
    setSuccessMsg(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      setError('Reference audio file must be under 12 MB (10–30 seconds of clear speech is ideal).');
      return;
    }
    setReferenceAudio(file, file.name, file.type || 'audio/mpeg');
    if (!profileName.trim()) {
      const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      setProfileName(cleanName.slice(0, 32) || 'Custom Cloned Voice');
    }
  };

  const startRecording = async () => {
    setError(null);
    setSuccessMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : 'audio/mp4';

      const recorder = new MediaRecorder(stream, { mimeType: preferredMime });
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const cleanMime = preferredMime.split(';')[0];
        const recordedBlob = new Blob(chunksRef.current, { type: cleanMime });
        setReferenceAudio(recordedBlob, `Mic Recording (${recordingSeconds}s)`, cleanMime);
        if (!profileName.trim()) {
          setProfileName(`My Voice Clone ${clonedProfiles.length + 1}`);
        }
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => {
          if (prev >= 45) {
            stopRecording();
            return prev;
          }
          return prev + 1;
        });
      }, 1000);
    } catch (err: any) {
      console.error('Microphone error:', err);
      setError('Could not access microphone. Please allow mic permission or upload an audio clip instead.');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleAnalyzeAndClone = async () => {
    if (!audioBlob || isProfiling) return;
    setIsProfiling(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const base64Audio = await blobToBase64(audioBlob);
      const cleanMime = (audioMimeType || 'audio/wav').split(';')[0];
      const ai = new GoogleGenAI({ apiKey: 'server-side' });

      const simplifiedVoices = voices.map((v) => ({
        name: v.name,
        gender: v.analysis.gender,
        pitch: v.analysis.pitch,
        characteristics: v.analysis.characteristics,
      }));

      const prompt = `You are an expert acoustic voice profiler and speech synthesis cloning director.
Listen carefully to the attached voice reference audio clip.

Available Gemini Base Voices:
${JSON.stringify(simplifiedVoices)}

Your task:
1. Analyze the speaker's vocal DNA: gender, pitch range, accent/dialect (especially detecting Indian Hindi, Hinglish, regional Indian, or global nuances), timbre/texture (warm, husky, crisp, resonant, bright, deep), speaking pace/rhythm, breathing habits, and emotional tone.
2. Select the SINGLE acoustically closest baseVoiceName from the Available Gemini Base Voices list above.
3. Write a detailed, actionable directorPrompt (3-4 sentences) instructing a TTS actor how to replicate this exact speaker's accent, vocal cadence, pitch inflections, warmth, micro-pauses, and emotional delivery style when speaking Hindi, Hinglish, or English.
4. Provide a concise 1-2 sentence summary describing the cloned vocal persona.`;

      const response = await ai.models.generateContent({
        model: modelConfig.analysisModel || 'gemini-3-flash-preview',
        exactModel: modelConfig.useCustomAnalysisModel,
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: cleanMime,
                  data: base64Audio,
                },
              },
            ],
          },
        ],
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              baseVoiceName: { type: Type.STRING },
              gender: { type: Type.STRING },
              pitch: { type: Type.STRING },
              accent: { type: Type.STRING },
              timbre: { type: Type.STRING },
              speakingStyle: { type: Type.STRING },
              emotionalTone: { type: Type.STRING },
              directorPrompt: { type: Type.STRING },
              summary: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      const matchedVoice =
        voices.find((v) => v.name.toLowerCase() === String(parsed.baseVoiceName || '').toLowerCase())?.name ||
        voices[0].name;

      const newProfile: ClonedVoiceProfile = {
        id: `clone_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: profileName.trim() || `Cloned Voice ${clonedProfiles.length + 1}`,
        baseVoiceName: matchedVoice,
        createdAt: new Date().toLocaleDateString(),
        referenceSource: audioSourceLabel || 'Reference Audio',
        gender: parsed.gender || 'Natural',
        pitch: parsed.pitch || 'Medium',
        accent: parsed.accent || 'Natural Indian / Hinglish',
        timbre: parsed.timbre || 'Warm & Expressive',
        speakingStyle: parsed.speakingStyle || 'Conversational',
        emotionalTone: parsed.emotionalTone || 'Balanced',
        directorPrompt:
          parsed.directorPrompt ||
          'Speak with natural human warmth, authentic Indian/Hinglish cadence, and lifelike conversational inflection.',
        summary: parsed.summary || 'Custom acoustic voice style profile extracted via Gemini multimodal audio.',
      };

      onSaveProfile(newProfile);
      setSuccessMsg(`Voice style "${newProfile.name}" created and matched to base character ${matchedVoice}!`);
      setProfileName('');
    } catch (err: any) {
      console.error('Voice Clone Profiling Error:', err);
      setError(
        err?.message ||
          'Failed to analyze reference audio. Try a shorter 5–25 second WAV or MP3 clip, or switch your Analysis model.'
      );
    } finally {
      setIsProfiling(false);
    }
  };

  const handleTestClonedVoice = async (profile: ClonedVoiceProfile) => {
    if (!testScript.trim() || testingProfileId) return;
    setTestingProfileId(profile.id);
    setError(null);

    try {
      const ai = new GoogleGenAI({ apiKey: 'server-side' });
      const ttsModel = modelConfig.ttsModel.trim() || 'gemini-2.5-flash-preview-tts';
      const prompt = `Read the following Hindi/Hinglish script aloud matching this cloned vocal style (${profile.name}): ${profile.directorPrompt} Accent: ${profile.accent}. Timbre: ${profile.timbre}. Speak naturally without reading these instructions.\n\n${testScript.trim()}`;

      const response = await ai.models.generateContent({
        model: ttsModel,
        exactModel: true,
        contents: [{ parts: [{ text: prompt }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: profile.baseVoiceName } },
          },
        },
      });

      const parts = response?.candidates?.[0]?.content?.parts || [];
      const audioPart = parts.find((p: any) => p?.inlineData?.data);
      const audioData: string | undefined = audioPart?.inlineData?.data;
      const mimeType: string | undefined = audioPart?.inlineData?.mimeType;

      if (!audioData) throw new Error('No audio returned for voice clone test.');

      const playable = buildPlayableAudioFromGemini(audioData, mimeType);
      setTestTake({
        id: `test_${Date.now()}`,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        text: testScript.trim(),
        voiceName: profile.baseVoiceName,
        clonedProfileName: profile.name,
        emotionLabel: profile.emotionalTone,
        languageMode: 'hinglish',
        ttsModel,
        audioUrl: playable.url,
        blob: playable.blob,
        durationSec: playable.durationSec,
        sizeBytes: playable.sizeBytes,
        waveformPeaks: playable.waveformPeaks,
      });
    } catch (err: any) {
      console.error('Cloned voice test error:', err);
      setError(err?.message || 'Failed to synthesize test audio for this cloned voice.');
    } finally {
      setTestingProfileId(null);
    }
  };

  return (
    <div className="w-full h-full overflow-y-auto custom-scrollbar">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-16 space-y-6">
        {/* Header & Transparent Capability Banner */}
        <div className="rounded-3xl bg-gradient-to-br from-purple-600/10 via-indigo-500/5 to-transparent dark:from-purple-900/30 dark:via-indigo-950/30 dark:to-zinc-900 border border-purple-200/70 dark:border-purple-800/50 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-purple-700 dark:text-purple-300 text-xs font-bold uppercase tracking-wider">
              <Fingerprint size={15} />
              <span>Voice Style Clone Lab</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-serif font-medium text-zinc-900 dark:text-white">
              Clone Any Voice Style from a Sample Clip
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl">
              Record 5–25 seconds of Hindi, Hinglish, or English speech (or upload an audio sample). Gemini analyzes your voice&apos;s acoustic DNA—pitch, timbre, Indian accent, cadence &amp; emotion—matches the closest Gemini base character, and builds a reusable style-clone profile.
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-zinc-900/80 border border-zinc-200 dark:border-zinc-800 max-w-xs shrink-0 flex items-start gap-2.5">
            <Info size={16} className="text-indigo-500 shrink-0 mt-0.5" />
            <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
              <strong>How Gemini Voice Cloning works:</strong> Gemini&apos;s public TTS API uses 30 studio base voices guided by acoustic style prompting (raw speaker-embedding cloning is not currently exposed). Our lab extracts full vocal DNA to closely mirror your reference voice&apos;s style, accent, and energy.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: Create New Voice Clone Profile */}
          <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 shadow-sm space-y-5">
            <h3 className="text-base font-bold text-zinc-900 dark:text-white flex items-center gap-2">
              <Sparkles size={16} className="text-purple-600 dark:text-purple-400" />
              <span>Create New Cloned Voice Profile</span>
            </h3>

            {/* Profile Name */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Voice Profile Name
              </label>
              <input
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="e.g. My Hindi Narrator, Mumbai RJ Voice..."
                className="w-full px-4 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-purple-500/30 focus:border-purple-500"
              />
            </div>

            {/* Record OR Upload Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Mic Recorder */}
              <button
                type="button"
                onClick={isRecording ? stopRecording : startRecording}
                className={`p-4 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-2 transition-all ${
                  isRecording
                    ? 'border-red-500 bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 animate-pulse'
                    : 'border-zinc-200 dark:border-zinc-700 hover:border-purple-400 bg-zinc-50/70 dark:bg-zinc-800/40 text-zinc-700 dark:text-zinc-200'
                }`}
              >
                <div
                  className={`h-11 w-11 rounded-full flex items-center justify-center ${
                    isRecording
                      ? 'bg-red-600 text-white'
                      : 'bg-purple-600 text-white shadow-md shadow-purple-500/20'
                  }`}
                >
                  {isRecording ? <Square size={16} fill="currentColor" /> : <Mic size={18} />}
                </div>
                <span className="text-xs font-bold">
                  {isRecording ? `Stop (${formatDuration(recordingSeconds)})` : 'Record Mic Sample'}
                </span>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400 text-center">
                  {isRecording ? 'Speak naturally in Hindi/Hinglish...' : '5–25s clean voice clip'}
                </span>
              </button>

              {/* Upload File */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isRecording}
                className="p-4 rounded-2xl border-2 border-dashed border-zinc-200 dark:border-zinc-700 hover:border-indigo-400 bg-zinc-50/70 dark:bg-zinc-800/40 text-zinc-700 dark:text-zinc-200 flex flex-col items-center justify-center gap-2 transition-all disabled:opacity-50"
              >
                <div className="h-11 w-11 rounded-full bg-zinc-900 dark:bg-indigo-600 text-white flex items-center justify-center shadow-md">
                  <Upload size={18} />
                </div>
                <span className="text-xs font-bold">Upload Audio File</span>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400 text-center">
                  WAV, MP3, M4A, WEBM (max 12MB)
                </span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {/* Loaded Audio Preview */}
            {audioPreviewUrl && (
              <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileAudio size={15} className="text-purple-600 shrink-0" />
                    <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                      {audioSourceLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAudioBlob(null);
                      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
                      setAudioPreviewUrl(null);
                      setAudioSourceLabel('');
                    }}
                    className="text-xs text-zinc-400 hover:text-red-500"
                  >
                    Remove
                  </button>
                </div>
                <audio controls src={audioPreviewUrl} className="w-full h-9" />
              </div>
            )}

            {/* Error / Success Messages */}
            {error && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/60 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
                <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Extract Voice DNA CTA */}
            <button
              type="button"
              onClick={handleAnalyzeAndClone}
              disabled={!audioBlob || isProfiling || isRecording}
              className="w-full py-3 px-5 rounded-full bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-sm font-semibold shadow-lg shadow-purple-500/20 transition-all flex items-center justify-center gap-2 active:scale-95"
            >
              {isProfiling ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Analyzing Voice DNA with Gemini...</span>
                </>
              ) : (
                <>
                  <Fingerprint size={16} />
                  <span>Analyze &amp; Save Cloned Voice Style</span>
                </>
              )}
            </button>
          </div>

          {/* RIGHT: Saved Cloned Voices & Quick Test */}
          <div className="lg:col-span-7 space-y-5">
            {/* Quick Test Script Bar */}
            <div className="rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Quick Test Script (Hindi / Hinglish)
                </label>
                <span className="text-[11px] font-mono text-zinc-400">{modelConfig.ttsModel}</span>
              </div>
              <textarea
                value={testScript}
                onChange={(e) => setTestScript(e.target.value)}
                rows={2}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 text-sm text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/30 resize-none"
              />
              {testTake && <WaveformPlayer take={testTake} autoPlay />}
            </div>

            {/* Saved Profiles List */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 px-1">
                Saved Cloned Voice Styles ({clonedProfiles.length})
              </h3>

              {clonedProfiles.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-zinc-300 dark:border-zinc-800 p-10 text-center bg-white/50 dark:bg-zinc-900/40">
                  <Fingerprint size={36} className="mx-auto text-zinc-300 dark:text-zinc-700 mb-3" />
                  <h4 className="text-base font-semibold text-zinc-800 dark:text-zinc-200">
                    No cloned voice profiles yet
                  </h4>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-sm mx-auto">
                    Record your own voice or upload a short Hindi/Hinglish audio reference on the left to extract its vocal DNA and use it in the Speech Studio.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {clonedProfiles.map((profile) => {
                    const isTesting = testingProfileId === profile.id;
                    return (
                      <div
                        key={profile.id}
                        className="rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 shadow-sm space-y-3.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-base font-bold text-zinc-900 dark:text-white">
                                {profile.name}
                              </h4>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800">
                                Matched Base: {profile.baseVoiceName}
                              </span>
                            </div>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                              Source: {profile.referenceSource} • Created {profile.createdAt}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleTestClonedVoice(profile)}
                              disabled={Boolean(testingProfileId)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 text-xs font-semibold transition-colors disabled:opacity-50"
                            >
                              {isTesting ? (
                                <Loader2 size={13} className="animate-spin" />
                              ) : (
                                <Volume2 size={13} />
                              )}
                              <span>{isTesting ? 'Testing...' : 'Test Voice'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onUseProfileInStudio(profile.id)}
                              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-sm transition-colors"
                            >
                              <span>Use in Studio</span>
                              <ArrowRight size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteProfile(profile.id)}
                              className="p-1.5 rounded-full text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                              aria-label={`Delete ${profile.name}`}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>

                        {/* Acoustic DNA Pills */}
                        <div className="flex flex-wrap gap-1.5 text-[11px]">
                          <span className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                            <strong>Gender:</strong> {profile.gender}
                          </span>
                          <span className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                            <strong>Pitch:</strong> {profile.pitch}
                          </span>
                          <span className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                            <strong>Accent:</strong> {profile.accent}
                          </span>
                          <span className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                            <strong>Timbre:</strong> {profile.timbre}
                          </span>
                          <span className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                            <strong>Tone:</strong> {profile.emotionalTone}
                          </span>
                        </div>

                        <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed bg-zinc-50 dark:bg-zinc-950/50 p-3 rounded-xl border border-zinc-100 dark:border-zinc-800/80">
                          {profile.directorPrompt}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VoiceCloneLab;
