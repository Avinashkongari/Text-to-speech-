/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { VOICE_DATA } from './constants';
import { GoogleGenAI } from './genaiProxy';
import Carousel3D from './components/Carousel3D';
import GridView from './components/GridView';
import VoiceFinder from './components/VoiceFinder';
import AiResultCard from './components/AiResultCard';
import SpeechStudio from './components/SpeechStudio';
import VoiceCloneLab from './components/VoiceCloneLab';
import ModelSettingsModal from './components/ModelSettingsModal';
import {
  FilterState,
  AiRecommendation,
  StudioTab,
  ClonedVoiceProfile,
  GeneratedAudioTake,
  GeminiModelInfo,
  ModelConfig,
} from './types';
import {
  Info,
  Mic,
  Sparkles,
  Fingerprint,
  Library,
  Cpu,
  Sun,
  Moon,
  Search,
  ChevronDown,
  GalleryHorizontalEnd,
  LayoutGrid,
} from 'lucide-react';

const CLONED_PROFILES_STORAGE_KEY = 'vanistudio_cloned_profiles_v1';
const MODEL_CONFIG_STORAGE_KEY = 'vanistudio_model_config_v1';

const DEFAULT_MODEL_CONFIG: ModelConfig = {
  ttsModel: 'gemini-2.5-flash-preview-tts',
  analysisModel: 'gemini-3-flash-preview',
  useCustomTtsModel: false,
  useCustomAnalysisModel: false,
};

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<StudioTab>('studio');
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);

  // Selected voice character & cloned profiles
  const [selectedVoiceName, setSelectedVoiceName] = useState<string>('Sulafat');
  const [clonedProfiles, setClonedProfiles] = useState<ClonedVoiceProfile[]>(() => {
    try {
      const raw = localStorage.getItem(CLONED_PROFILES_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [activeClonedProfileId, setActiveClonedProfileId] = useState<string | null>(null);

  // Session generated audio takes
  const [takes, setTakes] = useState<GeneratedAudioTake[]>([]);

  // Connected Gemini Account & Models state
  const [modelConfig, setModelConfig] = useState<ModelConfig>(() => {
    try {
      const raw = localStorage.getItem(MODEL_CONFIG_STORAGE_KEY);
      return raw ? { ...DEFAULT_MODEL_CONFIG, ...JSON.parse(raw) } : DEFAULT_MODEL_CONFIG;
    } catch {
      return DEFAULT_MODEL_CONFIG;
    }
  });
  const [geminiConnected, setGeminiConnected] = useState<boolean>(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [availableModels, setAvailableModels] = useState<GeminiModelInfo[]>([]);
  const [isLoadingModels, setIsLoadingModels] = useState<boolean>(false);
  const [showModelSettings, setShowModelSettings] = useState<boolean>(false);

  // Voice Library state
  const [playingVoice, setPlayingVoice] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiRecommendation | null>(null);
  const [isAiCardVisible, setIsAiCardVisible] = useState(false);
  const [showVoiceFinder, setShowVoiceFinder] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'carousel'>('grid');
  const [activeIndex, setActiveIndex] = useState(0);
  const [filters, setFilters] = useState<FilterState>({
    gender: 'All',
    pitch: 'All',
    search: '',
  });

  // Theme Management
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // Persist cloned profiles
  useEffect(() => {
    try {
      localStorage.setItem(CLONED_PROFILES_STORAGE_KEY, JSON.stringify(clonedProfiles));
    } catch {}
  }, [clonedProfiles]);

  // Persist model config
  useEffect(() => {
    try {
      localStorage.setItem(MODEL_CONFIG_STORAGE_KEY, JSON.stringify(modelConfig));
    } catch {}
  }, [modelConfig]);

  // Live Gemini Account Models Sync
  const fetchAccountModels = useCallback(async () => {
    setIsLoadingModels(true);
    setConnectionError(null);
    try {
      const ai = new GoogleGenAI({ apiKey: 'server-side' });
      const res = await ai.models.list();
      setGeminiConnected(Boolean(res.connected));
      if (res.error) setConnectionError(res.error);
      if (Array.isArray(res.models)) {
        setAvailableModels(res.models);
      }
    } catch (err: any) {
      setGeminiConnected(false);
      setConnectionError(err?.message || 'Unable to connect to Gemini account.');
    } finally {
      setIsLoadingModels(false);
    }
  }, []);

  useEffect(() => {
    fetchAccountModels();
  }, [fetchAccountModels]);

  // Stop library sample playback when switching tabs
  useEffect(() => {
    if (activeTab !== 'library') {
      setPlayingVoice(null);
    }
  }, [activeTab]);

  const uniqueGenders = useMemo(
    () => Array.from(new Set(VOICE_DATA.map((v) => v.analysis.gender))).sort(),
    []
  );
  const uniquePitches = useMemo(
    () => Array.from(new Set(VOICE_DATA.map((v) => v.analysis.pitch))).sort(),
    []
  );

  const filteredVoices = useMemo(() => {
    if (aiResult) {
      const recommended = aiResult.voiceNames
        .map((name) => VOICE_DATA.find((v) => v.name === name))
        .filter((v): v is (typeof VOICE_DATA)[0] => !!v);
      return recommended.length > 0 ? recommended : VOICE_DATA;
    }

    return VOICE_DATA.filter((voice) => {
      const matchGender = filters.gender === 'All' || voice.analysis.gender === filters.gender;
      const matchPitch = filters.pitch === 'All' || voice.analysis.pitch === filters.pitch;
      const searchLower = filters.search.toLowerCase();
      const matchSearch =
        filters.search === '' ||
        voice.name.toLowerCase().includes(searchLower) ||
        voice.characteristics.some((c) => c.toLowerCase().includes(searchLower)) ||
        voice.analysis.characteristics.some((c) => c.toLowerCase().includes(searchLower)) ||
        voice.analysis.gender.toLowerCase().startsWith(searchLower) ||
        voice.pitch.toLowerCase().includes(searchLower) ||
        voice.analysis.pitch.toLowerCase().includes(searchLower);

      return matchGender && matchPitch && matchSearch;
    });
  }, [filters, aiResult]);

  useEffect(() => {
    setActiveIndex(0);
  }, [filteredVoices.length]);

  const handlePlayToggle = (voiceName: string) => {
    setPlayingVoice((current) => (current === voiceName ? null : voiceName));
  };

  const handleSelectVoiceForStudio = (voiceName: string) => {
    setActiveClonedProfileId(null);
    setSelectedVoiceName(voiceName);
    setPlayingVoice(null);
    setAiResult(null);
    setIsAiCardVisible(false);
    setActiveTab('studio');
  };

  const handleSaveClonedProfile = (profile: ClonedVoiceProfile) => {
    setClonedProfiles((prev) => [profile, ...prev]);
  };

  const handleDeleteClonedProfile = (id: string) => {
    setClonedProfiles((prev) => prev.filter((p) => p.id !== id));
    if (activeClonedProfileId === id) {
      setActiveClonedProfileId(null);
    }
  };

  const handleUseClonedProfileInStudio = (profileId: string) => {
    const found = clonedProfiles.find((p) => p.id === profileId);
    if (found) {
      setActiveClonedProfileId(found.id);
      setSelectedVoiceName(found.baseVoiceName);
      setActiveTab('studio');
    }
  };

  const handleAddTake = (take: GeneratedAudioTake) => {
    setTakes((prev) => [take, ...prev]);
  };

  const handleDeleteTake = (id: string) => {
    setTakes((prev) => {
      const target = prev.find((t) => t.id === id);
      if (target) URL.revokeObjectURL(target.audioUrl);
      return prev.filter((t) => t.id !== id);
    });
  };

  const clearAiResult = () => {
    setAiResult(null);
    setIsAiCardVisible(false);
    setFilters((prev) => ({ ...prev, search: '' }));
  };

  const isModalOpen = showVoiceFinder || showModelSettings || Boolean(aiResult && isAiCardVisible);

  const shortTtsModelName = modelConfig.ttsModel
    .replace('gemini-', '')
    .replace('-preview-tts', ' TTS')
    .replace('-tts', ' TTS');

  return (
    <div className="h-screen w-screen bg-[#F8F8FA] dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100 font-sans overflow-hidden flex flex-col relative transition-colors duration-300">
      {/* Subtle Ambient Background */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <div className="absolute top-[-18%] right-[-8%] w-[560px] h-[560px] rounded-full bg-indigo-100/60 dark:bg-indigo-900/15 blur-3xl"></div>
        <div className="absolute bottom-[-15%] left-[-8%] w-[520px] h-[520px] rounded-full bg-purple-100/50 dark:bg-purple-900/15 blur-3xl"></div>
      </div>

      {/* Main Content Container */}
      <div
        className="flex flex-col flex-1 overflow-hidden relative z-10"
        aria-hidden={isModalOpen}
        inert={isModalOpen}
        style={isModalOpen ? { pointerEvents: 'none' } : {}}
      >
        {/* Top Studio Navigation Bar */}
        <header className="w-full bg-white/85 dark:bg-zinc-950/85 backdrop-blur-xl border-b border-zinc-200 dark:border-zinc-800/90 z-40 shrink-0">
          <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
            {/* Brand */}
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center shadow-md shadow-indigo-500/20">
                <Mic size={18} className="text-white" />
              </div>
              <div className="hidden sm:block leading-tight">
                <h1 className="text-base font-bold tracking-tight text-zinc-900 dark:text-white">
                  VaniStudio
                </h1>
                <p className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                  Hindi &amp; Hinglish AI Voice TTS
                </p>
              </div>
            </div>

            {/* Center Navigation Tabs */}
            <nav
              aria-label="Studio sections"
              className="flex items-center p-1 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800"
            >
              <button
                type="button"
                onClick={() => setActiveTab('studio')}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                  activeTab === 'studio'
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <Sparkles size={14} className={activeTab === 'studio' ? 'text-indigo-500' : ''} />
                <span>Speech Studio</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('clone')}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                  activeTab === 'clone'
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <Fingerprint size={14} className={activeTab === 'clone' ? 'text-purple-500' : ''} />
                <span>Voice Clone</span>
                {clonedProfiles.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-purple-600 text-white">
                    {clonedProfiles.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('library')}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                  activeTab === 'library'
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <Library size={14} className={activeTab === 'library' ? 'text-indigo-500' : ''} />
                <span className="hidden md:inline">Voice Characters</span>
                <span className="md:hidden">Voices</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
                  {VOICE_DATA.length}
                </span>
              </button>
            </nav>

            {/* Right Actions: Gemini Model Selector + Theme Toggle */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowModelSettings(true)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-indigo-400 dark:hover:border-indigo-500 text-xs font-semibold text-zinc-800 dark:text-zinc-200 transition-colors"
                title="Configure connected Gemini account models"
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    geminiConnected ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                <Cpu size={13} className="text-indigo-500 hidden sm:inline" />
                <span className="max-w-[110px] sm:max-w-[150px] truncate">{shortTtsModelName}</span>
                <ChevronDown size={12} className="text-zinc-400" />
              </button>

              <button
                type="button"
                onClick={() => setIsDarkMode(!isDarkMode)}
                className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
                title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                aria-label="Toggle theme"
              >
                {isDarkMode ? <Sun size={15} /> : <Moon size={15} />}
              </button>
            </div>
          </div>

          {/* Sub-bar for Voice Library filters when on Library tab */}
          {activeTab === 'library' && (
            <div className="border-t border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/70 dark:bg-zinc-900/50">
              <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setShowVoiceFinder(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-zinc-900 dark:bg-indigo-600 hover:bg-indigo-600 dark:hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition-colors"
                  >
                    <Sparkles size={13} />
                    <span>AI Casting Director</span>
                  </button>

                  <div className="relative">
                    <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                    <input
                      type="text"
                      value={filters.search}
                      onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                      placeholder="Search voice characters..."
                      className="pl-8 pr-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white w-44 sm:w-56 focus:outline-none focus:border-indigo-400"
                    />
                  </div>

                  <select
                    value={filters.gender}
                    onChange={(e) => setFilters({ ...filters, gender: e.target.value })}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    <option value="All">All Genders</option>
                    {uniqueGenders.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>

                  <select
                    value={filters.pitch}
                    onChange={(e) => setFilters({ ...filters, pitch: e.target.value })}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    <option value="All">All Pitches</option>
                    {uniquePitches.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex bg-white dark:bg-zinc-900 p-1 rounded-lg border border-zinc-200 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`p-1.5 rounded-md transition-all ${
                      viewMode === 'grid'
                        ? 'bg-zinc-900 dark:bg-indigo-600 text-white'
                        : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
                    }`}
                    title="Grid View"
                  >
                    <LayoutGrid size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('carousel')}
                    className={`p-1.5 rounded-md transition-all ${
                      viewMode === 'carousel'
                        ? 'bg-zinc-900 dark:bg-indigo-600 text-white'
                        : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
                    }`}
                    title="3D Carousel View"
                  >
                    <GalleryHorizontalEnd size={14} />
                  </button>
                </div>
              </div>
            </div>
          )}
        </header>

        {/* Active View Workspace */}
        <main className="flex-1 relative flex flex-col overflow-hidden">
          {activeTab === 'studio' && (
            <SpeechStudio
              voices={VOICE_DATA}
              selectedVoiceName={selectedVoiceName}
              onSelectVoiceName={setSelectedVoiceName}
              clonedProfiles={clonedProfiles}
              activeClonedProfileId={activeClonedProfileId}
              onSelectClonedProfileId={setActiveClonedProfileId}
              modelConfig={modelConfig}
              onOpenModelSettings={() => setShowModelSettings(true)}
              onOpenVoiceLibrary={() => setActiveTab('library')}
              onOpenVoiceCloneLab={() => setActiveTab('clone')}
              takes={takes}
              onAddTake={handleAddTake}
              onDeleteTake={handleDeleteTake}
            />
          )}

          {activeTab === 'clone' && (
            <VoiceCloneLab
              voices={VOICE_DATA}
              clonedProfiles={clonedProfiles}
              onSaveProfile={handleSaveClonedProfile}
              onDeleteProfile={handleDeleteClonedProfile}
              onUseProfileInStudio={handleUseClonedProfileInStudio}
              modelConfig={modelConfig}
            />
          )}

          {activeTab === 'library' && (
            <>
              {filteredVoices.length > 0 ? (
                viewMode === 'carousel' ? (
                  <div className="w-full flex-1 flex items-center justify-center pb-8 min-h-0">
                    <Carousel3D
                      voices={filteredVoices}
                      activeIndex={activeIndex}
                      onChange={setActiveIndex}
                      playingVoice={playingVoice}
                      onPlayToggle={handlePlayToggle}
                      disabled={isModalOpen}
                      selectedVoiceName={selectedVoiceName}
                      onSelectForStudio={handleSelectVoiceForStudio}
                    />
                  </div>
                ) : (
                  <div className="flex-1 overflow-hidden">
                    <GridView
                      voices={filteredVoices}
                      playingVoice={playingVoice}
                      onPlayToggle={handlePlayToggle}
                      selectedVoiceName={selectedVoiceName}
                      onSelectForStudio={handleSelectVoiceForStudio}
                    />
                  </div>
                )
              ) : (
                <div className="w-full h-full flex items-center justify-center pb-24">
                  <div className="text-center animate-fade-in">
                    <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 mb-6 shadow-sm">
                      <Info size={32} className="text-zinc-300 dark:text-zinc-500" />
                    </div>
                    <h3 className="text-xl font-serif text-zinc-900 dark:text-white mb-2">
                      No voices found
                    </h3>
                    <p className="text-zinc-500 dark:text-zinc-400 mb-6">
                      Try adjusting your filters or use AI Casting Director.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowVoiceFinder(true)}
                      className="px-4 py-2 bg-zinc-900 dark:bg-indigo-600 text-white rounded-full text-sm font-medium hover:bg-zinc-800 dark:hover:bg-indigo-500 transition-colors"
                    >
                      Open AI Casting
                    </button>
                  </div>
                </div>
              )}

              {!aiResult && filteredVoices.length > 0 && viewMode === 'carousel' && (
                <div className="absolute bottom-4 left-0 right-0 text-center pointer-events-none">
                  <p className="text-xs text-zinc-400 dark:text-zinc-500 font-medium tracking-widest uppercase bg-white/60 dark:bg-zinc-900/60 backdrop-blur-sm inline-block px-3 py-1 rounded-full border border-zinc-200/60 dark:border-zinc-800">
                    {activeIndex + 1} / {filteredVoices.length}
                  </p>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      <ModelSettingsModal
        isOpen={showModelSettings}
        onClose={() => setShowModelSettings(false)}
        connected={geminiConnected}
        connectionError={connectionError}
        availableModels={availableModels}
        isLoadingModels={isLoadingModels}
        onRefreshModels={fetchAccountModels}
        modelConfig={modelConfig}
        onChangeModelConfig={setModelConfig}
      />

      {showVoiceFinder && (
        <VoiceFinder
          voices={VOICE_DATA}
          analysisModel={modelConfig.analysisModel}
          useCustomAnalysisModel={modelConfig.useCustomAnalysisModel}
          onRecommendation={(rec) => {
            if (rec) {
              setAiResult(rec);
              setIsAiCardVisible(true);
              setFilters((prev) => ({ ...prev, search: '' }));
            }
            setShowVoiceFinder(false);
          }}
          onClose={() => setShowVoiceFinder(false)}
        />
      )}

      {aiResult && isAiCardVisible && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-zinc-900/60 backdrop-blur-sm animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ai-result-title"
        >
          <div className="absolute inset-0" onClick={clearAiResult}></div>
          <div className="relative w-full max-w-5xl animate-slide-up max-h-[90vh] overflow-hidden rounded-2xl">
            <AiResultCard
              result={aiResult}
              voices={filteredVoices}
              onClose={clearAiResult}
              ttsModel={modelConfig.ttsModel}
              onSelectVoiceForStudio={handleSelectVoiceForStudio}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default App;