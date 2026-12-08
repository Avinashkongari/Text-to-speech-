/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EmotionPreset, LanguageMode, PacingMode, ClonedVoiceProfile } from '../types';

export const DEFAULT_TTS_MODELS = [
  {
    id: 'gemini-2.5-flash-preview-tts',
    label: 'Gemini 2.5 Flash TTS',
    badge: 'Fast & Expressive',
    description: 'Low-latency expressive TTS with strong Hindi, Hinglish & multi-speaker support.',
  },
  {
    id: 'gemini-2.5-pro-preview-tts',
    label: 'Gemini 2.5 Pro TTS',
    badge: 'Studio Realism',
    description: 'Highest vocal realism, emotional nuance, breathing, and dramatic Hindi/Hinglish acting.',
  },
];

export const DEFAULT_ANALYSIS_MODELS = [
  {
    id: 'gemini-3-flash-preview',
    label: 'Gemini 3 Flash Preview',
    badge: 'Recommended',
    description: 'Fast script emotion analysis and multimodal voice DNA extraction.',
  },
  {
    id: 'gemini-3.1-pro-preview',
    label: 'Gemini 3.1 Pro Preview',
    badge: 'Deep Direction',
    description: 'Advanced cinematic script direction, Hinglish nuance, and detailed acoustic profiling.',
  },
  {
    id: 'gemini-2.5-flash',
    label: 'Gemini 2.5 Flash',
    badge: 'Balanced',
    description: 'Reliable multimodal analysis and fast audio profiling.',
  },
];

export const LANGUAGE_MODES: {
  id: LanguageMode;
  label: string;
  shortLabel: string;
  directive: string;
}[] = [
  {
    id: 'auto',
    label: 'Auto-Detect (Hindi / Hinglish / EN)',
    shortLabel: 'Auto',
    directive:
      'Detect the exact language mix in the script automatically. If Hindi or Romanized Hinglish is present, speak with authentic, natural Indian Hindi/Hinglish pronunciation and smooth code-switching (never sound robotic or overly Western on Hindi words).',
  },
  {
    id: 'hinglish',
    label: 'Hinglish (Conversational Indian)',
    shortLabel: 'Hinglish',
    directive:
      'Speak in natural, modern conversational Hinglish (Indian Hindi mixed with English) with authentic North Indian / urban Mumbai-Delhi pronunciation, natural rhythm, expressive inflections, and fluid code-switching.',
  },
  {
    id: 'hindi',
    label: 'Hindi (हिन्दी — Shuddh / Natural)',
    shortLabel: 'हिन्दी Hindi',
    directive:
      'Speak in pure, fluent, lifelike Hindi with authentic native Indian diction, clear matra pronunciation, natural nukta and retroflex consonants, and expressive human intonation.',
  },
  {
    id: 'english-in',
    label: 'Indian English (Natural)',
    shortLabel: 'Indian EN',
    directive:
      'Speak in polished, warm, natural Indian English with crisp articulation and lifelike conversational cadence.',
  },
  {
    id: 'english-global',
    label: 'Global English (Studio)',
    shortLabel: 'Global EN',
    directive:
      'Speak in clear, studio-quality natural English with realistic breath, warmth, and emotional nuance.',
  },
];

export const EMOTION_PRESETS: EmotionPreset[] = [
  {
    id: 'natural',
    label: 'Natural & Lifelike',
    nativeLabel: 'सहज',
    description: 'Realistic human warmth with subtle breaths and organic cadence',
    promptDirective: 'a completely natural, lifelike, human conversational tone with gentle breathing and organic phrasing',
    defaultPacing: 'natural',
    badgeColor: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
  },
  {
    id: 'storyteller',
    label: 'Warm Storyteller',
    nativeLabel: 'कहानीकार',
    description: 'Captivating narration with thoughtful pauses and rich warmth',
    promptDirective: 'a warm, captivating storyteller voice with expressive modulation, vivid imagery emphasis, and well-timed pauses',
    defaultPacing: 'natural',
    badgeColor: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/20',
  },
  {
    id: 'excited',
    label: 'Energetic & Hype',
    nativeLabel: 'उत्साहित',
    description: 'High energy, smiling voice for Reels, YouTube & promos',
    promptDirective: 'an upbeat, enthusiastic, high-energy voice with a smile in the tone, punchy emphasis, and lively momentum',
    defaultPacing: 'brisk',
    badgeColor: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/20',
  },
  {
    id: 'dramatic',
    label: 'Cinematic & Dramatic',
    nativeLabel: 'नाटकीय',
    description: 'Deep gravity, suspenseful pauses, movie trailer presence',
    promptDirective: 'a deeply cinematic, dramatic, intense tone with resonant weight, suspenseful micro-pauses, and theatrical gravitas',
    defaultPacing: 'slow',
    badgeColor: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/20',
  },
  {
    id: 'emotional',
    label: 'Emotional & Heartfelt',
    nativeLabel: 'भावुक',
    description: 'Tender, soulful, touching delivery for Shayari & drama',
    promptDirective: 'a deeply heartfelt, tender, soulful emotional tone with vulnerability, gentle sighs, and touching softness',
    defaultPacing: 'slow',
    badgeColor: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/20',
  },
  {
    id: 'podcast',
    label: 'Casual Podcast',
    nativeLabel: 'पॉडकास्ट',
    description: 'Effortless friend-to-friend Hinglish studio banter',
    promptDirective: 'a relaxed, relatable, charismatic podcast host voice sounding like an engaging friend talking close to the microphone',
    defaultPacing: 'natural',
    badgeColor: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/20',
  },
  {
    id: 'whisper',
    label: 'Intimate Whisper',
    nativeLabel: 'फुसफुसाहट',
    description: 'Hushed, close-mic breathy suspense or late-night mood',
    promptDirective: 'a soft, intimate, close-mic hushed whisper with airy breathiness and quiet intensity',
    defaultPacing: 'slow',
    badgeColor: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/20',
  },
  {
    id: 'news',
    label: 'Authoritative Anchor',
    nativeLabel: 'समाचार',
    description: 'Crisp, confident, broadcast-ready clarity and poise',
    promptDirective: 'a sharp, confident, authoritative broadcast anchor tone with crisp diction and steady journalistic poise',
    defaultPacing: 'natural',
    badgeColor: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/20',
  },
  {
    id: 'playful',
    label: 'Playful & Witty',
    nativeLabel: 'मज़ेदार',
    description: 'Light-hearted, cheeky, comedic timing with subtle chuckle',
    promptDirective: 'a playful, witty, amused tone with light comedic timing, lively pitch rises, and a warm humorous sparkle',
    defaultPacing: 'brisk',
    badgeColor: 'bg-pink-500/15 text-pink-700 dark:text-pink-300 border-pink-500/20',
  },
  {
    id: 'calm',
    label: 'Calm & Meditative',
    nativeLabel: 'शांत',
    description: 'Serene, grounding, soothing voice for wellness & devotion',
    promptDirective: 'a serene, soothing, unhurried meditative voice with calm gentle exhales and peaceful warmth',
    defaultPacing: 'slow',
    badgeColor: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/20',
  },
];

export const PACING_DIRECTIVES: Record<PacingMode, { label: string; directive: string }> = {
  slow: { label: 'Slow & Deliberate', directive: 'slow, unhurried pacing with rich pauses' },
  natural: { label: 'Natural Flow', directive: 'natural human conversational pacing' },
  brisk: { label: 'Brisk & Lively', directive: 'brisk, engaging, energetic pacing' },
  fast: { label: 'Fast & Punchy', directive: 'fast, snappy, punchy delivery' },
};

export const EXPRESSIVE_CUE_CHIPS = [
  { label: 'Pause', tag: '[pause]' },
  { label: 'Dramatic Pause', tag: '[dramatic pause]' },
  { label: 'Softly', tag: '[softly]' },
  { label: 'Excited', tag: '[excited]' },
  { label: 'Sighs', tag: '[sighs]' },
  { label: 'Laughs', tag: '[laughs softly]' },
  { label: 'Whisper', tag: '[whispering]' },
  { label: 'Warm', tag: '[warmly]' },
];

export const SAMPLE_SCRIPTS: {
  id: string;
  title: string;
  badge: string;
  language: LanguageMode;
  emotionId: string;
  recommendedVoice: string;
  isMultiSpeaker?: boolean;
  speaker1Name?: string;
  speaker2Name?: string;
  text: string;
}[] = [
  {
    id: 'hinglish-story',
    title: 'Hinglish Life Story',
    badge: 'Hinglish',
    language: 'hinglish',
    emotionId: 'storyteller',
    recommendedVoice: 'Sulafat',
    text: 'Yaar, sach bataun toh life mein kabhi-kabhi ek chhota sa pause lena bahut zaroori hota hai... [softly] Hum sab bhaag rahe hain — deadlines, targets, notifications — par kabhi shaam ki chai ke saath khud se baat ki hai? [warmly] Aaj thoda ruk jao, gehri saans lo, aur suno apne dil ki aawaz.',
  },
  {
    id: 'hindi-cinematic',
    title: 'Hindi Suspense Thriller',
    badge: 'हिन्दी',
    language: 'hindi',
    emotionId: 'dramatic',
    recommendedVoice: 'Charon',
    text: 'अँधेरी रात थी, और हवा में एक अजीब सी ख़ामोशी घुली हुई थी। [dramatic pause] दूर पहाड़ियों के पीछे से बिजली चमकी... तभी दरवाज़े पर किसी ने धीरे से दस्तक दी। [whispering] कौन हो सकता है इस वक़्त?',
  },
  {
    id: 'hinglish-promo',
    title: 'Creator Reel / Promo',
    badge: 'Hinglish',
    language: 'hinglish',
    emotionId: 'excited',
    recommendedVoice: 'Puck',
    text: 'Namaste dosto! [excited] Agar aap apne YouTube videos, podcasts ya Instagram Reels ke liye bilkul asli, studio-quality Hindi aur Hinglish voiceover chahte hain — toh ab intezaar khatam! Bas apna script paste kijiye, emotion select kijiye, aur seconds mein realistic audio download kijiye.',
  },
  {
    id: 'hindi-shayari',
    title: 'Emotional Shayari',
    badge: 'हिन्दी',
    language: 'hindi',
    emotionId: 'emotional',
    recommendedVoice: 'Vindemiatrix',
    text: 'वक़्त के साथ बहुत कुछ बदल जाता है... [sighs] कुछ लोग छूट जाते हैं, और कुछ यादें हमेशा के लिए दिल में ठहर जाती हैं। [warmly] पर यकीन मानिए, हर नई सुबह एक नई उम्मीद लेकर आती है।',
  },
  {
    id: 'hinglish-dialogue',
    title: '2-Speaker Podcast',
    badge: 'Dialogue',
    language: 'hinglish',
    emotionId: 'podcast',
    recommendedVoice: 'Puck',
    isMultiSpeaker: true,
    speaker1Name: 'Aarav',
    speaker2Name: 'Priya',
    text: 'Aarav: Yaar Priya, tumne apna naya Hindi podcast episode suna kya? Voice quality ekdum studio actor jaisi lag rahi hai!\nPriya: Haan Aarav! [laughs softly] Maine bas apna Hinglish script paste kiya, emotion set kiya aur realistic audio ready ho gaya.',
  },
];

/**
 * Constructs a clean, Gemini-TTS-optimized prompt so the model acts out emotions,
 * accent, pacing, and cloned voice style WITHOUT reading instructions aloud.
 */
export function buildTtsPrompt(options: {
  script: string;
  languageMode: LanguageMode;
  emotion: EmotionPreset;
  pacing: PacingMode;
  expressiveness: number; // 0..100
  directorNotes?: string;
  clonedProfile?: ClonedVoiceProfile | null;
  isMultiSpeaker?: boolean;
  speaker1Name?: string;
  speaker2Name?: string;
}): string {
  const lang = LANGUAGE_MODES.find((l) => l.id === options.languageMode) || LANGUAGE_MODES[0];
  const pacingInfo = PACING_DIRECTIVES[options.pacing];
  const exprDesc =
    options.expressiveness >= 75
      ? 'highly expressive, rich emotional dynamics, natural human breaths and emphasis'
      : options.expressiveness >= 40
        ? 'balanced natural expressiveness with realistic conversational inflection'
        : 'steady, calm, controlled studio consistency';

  const styleParts: string[] = [
    lang.directive,
    `Deliver with ${options.emotion.promptDirective}, using ${pacingInfo.directive}, and ${exprDesc}.`,
  ];

  if (options.clonedProfile) {
    styleParts.push(
      `Voice style match target (${options.clonedProfile.name}): ${options.clonedProfile.directorPrompt}`
    );
  }

  if (options.directorNotes && options.directorNotes.trim()) {
    styleParts.push(`Director's notes: ${options.directorNotes.trim()}`);
  }

  styleParts.push(
    'Act out any bracketed performance cues like [pause], [softly], [excited], [sighs], [laughs], [whispering], [warmly] naturally in your voice — never speak the bracketed cue words aloud.'
  );

  if (options.isMultiSpeaker && options.speaker1Name && options.speaker2Name) {
    return `TTS the following natural conversation between ${options.speaker1Name} and ${options.speaker2Name}. ${styleParts.join(' ')}\n\n${options.script.trim()}`;
  }

  return `Read the following script aloud with realistic human performance. ${styleParts.join(' ')}\n\n${options.script.trim()}`;
}
