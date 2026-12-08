/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  X,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Cpu,
  Volume2,
  Sparkles,
  Search,
  Sliders,
} from 'lucide-react';
import { GeminiModelInfo, ModelConfig } from '../types';
import { DEFAULT_ANALYSIS_MODELS, DEFAULT_TTS_MODELS } from '../utils/studioPresets';

interface ModelSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  connected: boolean;
  connectionError: string | null;
  availableModels: GeminiModelInfo[];
  isLoadingModels: boolean;
  onRefreshModels: () => void;
  modelConfig: ModelConfig;
  onChangeModelConfig: (next: ModelConfig) => void;
}

const ModelSettingsModal: React.FC<ModelSettingsModalProps> = ({
  isOpen,
  onClose,
  connected,
  connectionError,
  availableModels,
  isLoadingModels,
  onRefreshModels,
  modelConfig,
  onChangeModelConfig,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const accountTtsModels = useMemo(() => {
    const map = new Map<string, { id: string; label: string; description: string; fromAccount: boolean }>();
    for (const d of DEFAULT_TTS_MODELS) {
      map.set(d.id, { id: d.id, label: d.label, description: d.description, fromAccount: false });
    }
    for (const m of availableModels) {
      if (m.isTts) {
        const existing = map.get(m.id);
        map.set(m.id, {
          id: m.id,
          label: existing?.label || m.displayName || m.id,
          description: m.description || existing?.description || 'Available on your Gemini account',
          fromAccount: true,
        });
      }
    }
    return Array.from(map.values());
  }, [availableModels]);

  const accountAnalysisModels = useMemo(() => {
    const map = new Map<string, { id: string; label: string; description: string; fromAccount: boolean }>();
    for (const d of DEFAULT_ANALYSIS_MODELS) {
      map.set(d.id, { id: d.id, label: d.label, description: d.description, fromAccount: false });
    }
    for (const m of availableModels) {
      if (m.isAnalysisCapable) {
        const existing = map.get(m.id);
        map.set(m.id, {
          id: m.id,
          label: existing?.label || m.displayName || m.id,
          description: m.description || existing?.description || 'Available on your Gemini account',
          fromAccount: true,
        });
      }
    }
    return Array.from(map.values());
  }, [availableModels]);

  const filteredAllModels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return availableModels;
    return availableModels.filter(
      (m) =>
        m.id.toLowerCase().includes(q) ||
        m.displayName.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q)
    );
  }, [availableModels, searchQuery]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="model-settings-title"
    >
      <div className="absolute inset-0 bg-zinc-950/60 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full max-w-3xl max-h-[90vh] flex flex-col bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4 bg-zinc-50/70 dark:bg-zinc-950/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Cpu size={20} />
            </div>
            <div>
              <h2 id="model-settings-title" className="text-lg font-bold text-zinc-900 dark:text-white">
                Gemini Account & Model Selector
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Select live models from your connected Gemini account or enter a custom model ID
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition-colors"
            aria-label="Close model settings"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
          {/* Account Connection Status Banner */}
          <div
            className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              connected
                ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60'
                : 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/60'
            }`}
          >
            <div className="flex items-start gap-3">
              {connected ? (
                <CheckCircle2 size={20} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle size={20} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                  {connected ? 'Connected to your Gemini Account' : 'Gemini Account Key Needed'}
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                  {connected
                    ? `${availableModels.length} live model${availableModels.length === 1 ? '' : 's'} detected via AI Studio server-side credentials.`
                    : connectionError || 'Add GEMINI_API_KEY in AI Studio Settings > Secrets to sync your account models.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onRefreshModels}
              disabled={isLoadingModels}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors shrink-0 disabled:opacity-60"
            >
              <RefreshCw size={13} className={isLoadingModels ? 'animate-spin' : ''} />
              <span>{isLoadingModels ? 'Syncing...' : 'Sync Models'}</span>
            </button>
          </div>

          {/* TTS Model Selection */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Volume2 size={16} className="text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                  Text-to-Speech (Audio Output) Model
                </h3>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={modelConfig.useCustomTtsModel}
                  onChange={(e) =>
                    onChangeModelConfig({
                      ...modelConfig,
                      useCustomTtsModel: e.target.checked,
                    })
                  }
                  className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                />
                Custom Model ID
              </label>
            </div>

            {modelConfig.useCustomTtsModel ? (
              <div className="space-y-1.5">
                <input
                  type="text"
                  value={modelConfig.ttsModel}
                  onChange={(e) =>
                    onChangeModelConfig({ ...modelConfig, ttsModel: e.target.value })
                  }
                  placeholder="e.g. gemini-2.5-pro-preview-tts"
                  className="w-full px-4 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm font-mono text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Enter any TTS-capable Gemini model ID available on your account (e.g. <code>gemini-2.5-flash-preview-tts</code> or <code>gemini-2.5-pro-preview-tts</code>).
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {accountTtsModels.map((m) => {
                  const selected = modelConfig.ttsModel === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        onChangeModelConfig({
                          ...modelConfig,
                          ttsModel: m.id,
                          useCustomTtsModel: false,
                        })
                      }
                      className={`text-left p-3.5 rounded-2xl border transition-all ${
                        selected
                          ? 'bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-500 ring-1 ring-indigo-500/30'
                          : 'bg-zinc-50/50 dark:bg-zinc-800/40 border-zinc-200 dark:border-zinc-700 hover:border-zinc-300 dark:hover:border-zinc-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                          {m.label}
                        </span>
                        {m.fromAccount && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                            Verified
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 mt-0.5 truncate">
                        {m.id}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 line-clamp-2">
                        {m.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Script Analysis & Voice Clone Model Selection */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-purple-600 dark:text-purple-400" />
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                  Script Emotion Analyzer & Voice Clone Model
                </h3>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={modelConfig.useCustomAnalysisModel}
                  onChange={(e) =>
                    onChangeModelConfig({
                      ...modelConfig,
                      useCustomAnalysisModel: e.target.checked,
                    })
                  }
                  className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                />
                Custom Model ID
              </label>
            </div>

            {modelConfig.useCustomAnalysisModel ? (
              <div className="space-y-1.5">
                <input
                  type="text"
                  value={modelConfig.analysisModel}
                  onChange={(e) =>
                    onChangeModelConfig({ ...modelConfig, analysisModel: e.target.value })
                  }
                  placeholder="e.g. gemini-3-flash-preview"
                  className="w-full px-4 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm font-mono text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Used for Hindi/Hinglish script emotion detection and multimodal voice audio profiling.
                </p>
              </div>
            ) : (
              <div className="relative">
                <select
                  value={modelConfig.analysisModel}
                  onChange={(e) =>
                    onChangeModelConfig({
                      ...modelConfig,
                      analysisModel: e.target.value,
                      useCustomAnalysisModel: false,
                    })
                  }
                  className="w-full px-4 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm font-medium text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                >
                  {accountAnalysisModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label} ({m.id}) {m.fromAccount ? '✓ Account' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* All Account Models Browser */}
          {availableModels.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sliders size={15} className="text-zinc-500" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    All Live Models on Your Account ({availableModels.length})
                  </h3>
                </div>
                <div className="relative w-full sm:w-60">
                  <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter account models..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-transparent focus:border-indigo-400 text-zinc-900 dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="max-h-52 overflow-y-auto custom-scrollbar divide-y divide-zinc-100 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-2xl">
                {filteredAllModels.map((m) => (
                  <div
                    key={m.id}
                    className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-semibold text-zinc-900 dark:text-white truncate">
                          {m.id}
                        </span>
                        {m.isTts && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                            TTS
                          </span>
                        )}
                      </div>
                      {m.description && (
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                          {m.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onChangeModelConfig({
                            ...modelConfig,
                            ttsModel: m.id,
                            useCustomTtsModel: !m.isTts,
                          })
                        }
                        className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-zinc-100 dark:bg-zinc-800 hover:bg-indigo-600 hover:text-white text-zinc-700 dark:text-zinc-300 transition-colors"
                      >
                        Set TTS
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeModelConfig({
                            ...modelConfig,
                            analysisModel: m.id,
                            useCustomAnalysisModel: !m.isAnalysisCapable,
                          })
                        }
                        className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-zinc-100 dark:bg-zinc-800 hover:bg-purple-600 hover:text-white text-zinc-700 dark:text-zinc-300 transition-colors"
                      >
                        Set Analyzer
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/40 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 rounded-full bg-zinc-900 dark:bg-indigo-600 hover:bg-zinc-800 dark:hover:bg-indigo-500 text-white text-sm font-semibold transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

export default ModelSettingsModal;
