/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface VoiceAnalysis {
  gender: string;
  pitch: string;
  characteristics: string[];
  visualDescription: string;
}

export interface Voice {
  name: string;
  pitch: string;
  characteristics: string[];
  audioSampleUrl: string;
  fileUri: string;
  analysis: VoiceAnalysis;
  // Added for UI rendering
  imageUrl: string;
}

export interface FilterState {
  gender: string | 'All';
  pitch: string | 'All';
  search: string;
}

export interface AiRecommendation {
  voiceNames: string[];
  systemInstruction: string;
  sampleText: string;
}

export type StudioTab = 'studio' | 'clone' | 'library';

export type LanguageMode = 'auto' | 'hindi' | 'hinglish' | 'english-in' | 'english-global';

export type PacingMode = 'slow' | 'natural' | 'brisk' | 'fast';

export interface EmotionPreset {
  id: string;
  label: string;
  nativeLabel: string;
  description: string;
  promptDirective: string;
  defaultPacing: PacingMode;
  badgeColor: string;
}

export interface ClonedVoiceProfile {
  id: string;
  name: string;
  baseVoiceName: string;
  createdAt: string;
  referenceSource: string;
  gender: string;
  pitch: string;
  accent: string;
  timbre: string;
  speakingStyle: string;
  emotionalTone: string;
  directorPrompt: string;
  summary: string;
}

export interface ScriptSegmentEmotion {
  excerpt: string;
  emotion: string;
  deliveryTip: string;
}

export interface ScriptAnalysisResult {
  detectedLanguage: string;
  overallMood: string;
  recommendedEmotionId: string;
  recommendedVoiceName: string;
  alternativeVoices: string[];
  recommendedPacing: PacingMode;
  directorNotes: string;
  enhancedScript: string;
  segmentEmotions: ScriptSegmentEmotion[];
}

export interface GeneratedAudioTake {
  id: string;
  createdAt: string;
  text: string;
  voiceName: string;
  clonedProfileName?: string;
  emotionLabel: string;
  languageMode: LanguageMode;
  ttsModel: string;
  audioUrl: string;
  blob: Blob;
  durationSec: number;
  sizeBytes: number;
  waveformPeaks: number[];
  isMultiSpeaker?: boolean;
  speakerSummary?: string;
}

export interface GeminiModelInfo {
  id: string;
  displayName: string;
  description: string;
  supportedActions: string[];
  inputTokenLimit?: number;
  outputTokenLimit?: number;
  isTts: boolean;
  isAnalysisCapable: boolean;
}

export interface ModelConfig {
  ttsModel: string;
  analysisModel: string;
  useCustomTtsModel: boolean;
  useCustomAnalysisModel: boolean;
}