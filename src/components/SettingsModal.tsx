"use client";

import React, { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Shield,
  Trash2,
  Upload,
  Volume2,
  X,
  AlertCircle,
} from "lucide-react";
import { useChatStore } from "@/store/chatStore";
import { PERSONAS, PROVIDERS } from "@/lib/providers";
import { PersonaId, ProviderId } from "@/types/chat";

export function SettingsModal() {
  const settingsOpen = useChatStore((s) => s.settingsOpen);
  const setSettingsOpen = useChatStore((s) => s.setSettingsOpen);
  const settings = useChatStore((s) => s.settings);
  const conversations = useChatStore((s) => s.conversations);

  const setActiveProvider = useChatStore((s) => s.setActiveProvider);
  const updateProviderConfig = useChatStore((s) => s.updateProviderConfig);
  const setPersona = useChatStore((s) => s.setPersona);
  const setCustomSystemPrompt = useChatStore((s) => s.setCustomSystemPrompt);
  const setSessionOnlyKeys = useChatStore((s) => s.setSessionOnlyKeys);
  const updateVoiceSettings = useChatStore((s) => s.updateVoiceSettings);
  const clearAllConversations = useChatStore((s) => s.clearAllConversations);
  const importData = useChatStore((s) => s.importData);
  const user = useChatStore((s) => s.user);
  const tokenBalance = useChatStore((s) => s.tokenBalance);
  const useHostedCredits = useChatStore((s) => s.useHostedCredits);
  const setUseHostedCredits = useChatStore((s) => s.setUseHostedCredits);
  const setAuthModalOpen = useChatStore((s) => s.setAuthModalOpen);

  const [tab, setTab] = useState<"keys" | "persona" | "voice" | "data">("keys");
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const activePid = settings.activeProvider;
  const activeMeta = PROVIDERS[activePid];
  const activeCfg = settings.providers[activePid];

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: activePid,
          apiKey: activeCfg.apiKey.trim(),
          baseUrl: activeCfg.baseUrl?.trim() || activeMeta.defaultBaseUrl,
          projectId: activeCfg.projectId?.trim(),
          model: activeCfg.selectedModel,
          messages: [],
          test: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTestResult({
          ok: false,
          message: data.error || `HTTP ${res.status}`,
        });
      } else {
        setTestResult({
          ok: true,
          message: `Connected to ${activeMeta.name} (${activeCfg.selectedModel})`,
        });
      }
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : "Network error",
      });
    } finally {
      setTesting(false);
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(conversations, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `grok-monochrome-chats-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) {
        importData(parsed);
      }
    } catch {
      alert("Invalid JSON backup file.");
    }
    e.target.value = "";
  };

  return (
    <AnimatePresence>
      {settingsOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setSettingsOpen(false)}
        >
          <motion.div
            initial={{ scale: 0.98, opacity: 0, y: 6 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.98, opacity: 0, y: 6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-none border-[4px] border-black shadow-[8px_8px_0_#000] bg-[#FFFBEB] text-black overflow-hidden flex flex-col max-h-[88vh]"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b-[3px] border-black bg-[#FFEB3B]">
              <div>
                <h2 className="text-lg font-bold tracking-tight">
                  Settings &amp; API Keys (BYOK)
                </h2>
                <p className="text-xs font-medium text-black">
                  Keys stay in your browser and are never stored on any server.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close settings"
                onClick={() => setSettingsOpen(false)}
                className="p-1.5 rounded-none border-[2px] border-black bg-[#FF5252] text-black nb-press cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Navigation Tabs */}
            <div className="flex gap-2 px-5 py-3 border-b-[3px] border-black bg-[#FFFFFF]">
              {(
                [
                  { id: "keys", label: "API Keys" },
                  { id: "persona", label: "Persona" },
                  { id: "voice", label: "Voice" },
                  { id: "data", label: "Data & Backup" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider border-[2px] border-black transition-all duration-100 cursor-pointer ${
                    tab === t.id
                      ? "bg-black text-white shadow-[3px_3px_0_#2196F3]"
                      : "bg-[#FFFBEB] text-black hover:bg-[#FFEB3B]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Content */}
            <div className="p-5 overflow-y-auto space-y-5">
              {tab === "keys" && (
                <>
                  {/* Mode Switch: Hosted Free Granite Credits vs Own API Key */}
                  <div className="p-3.5 rounded-none border-[3px] border-black bg-[#FFEB3B] text-black shadow-[4px_4px_0_#000] space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider">
                        API Mode
                      </span>
                      {user ? (
                        <span className="font-mono text-xs font-bold px-2 py-0.5 border-[2px] border-black bg-[#4CAF50]">
                          {tokenBalance !== null
                            ? `${tokenBalance.toLocaleString()} Free Tokens`
                            : "Loading credits..."}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setSettingsOpen(false);
                            setAuthModalOpen(true);
                          }}
                          className="text-xs font-bold underline cursor-pointer"
                        >
                          Sign in for 50,000 free Granite tokens
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setUseHostedCredits(true)}
                        className={`px-3 py-2 text-xs font-bold border-[2px] border-black cursor-pointer ${
                          useHostedCredits
                            ? "bg-black text-white shadow-[2px_2px_0_#2196F3]"
                            : "bg-[#FFFFFF] text-black"
                        }`}
                      >
                        Free Granite Credits
                      </button>
                      <button
                        type="button"
                        onClick={() => setUseHostedCredits(false)}
                        className={`px-3 py-2 text-xs font-bold border-[2px] border-black cursor-pointer ${
                          !useHostedCredits
                            ? "bg-black text-white shadow-[2px_2px_0_#2196F3]"
                            : "bg-[#FFFFFF] text-black"
                        }`}
                      >
                        My Own Key (BYOK)
                      </button>
                    </div>
                  </div>

                  {/* Provider Selector Grid */}
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-2">
                      Active Provider
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {(Object.keys(PROVIDERS) as ProviderId[]).map((pid) => {
                        const meta = PROVIDERS[pid];
                        const configured = Boolean(
                          settings.providers[pid]?.apiKey?.trim()
                        );
                        const active = pid === activePid;
                        return (
                          <button
                            key={pid}
                            type="button"
                            onClick={() => {
                              setActiveProvider(pid);
                              setTestResult(null);
                            }}
                            className={`flex items-center justify-between px-3 py-2.5 rounded-none border-[2px] border-black text-left text-xs font-bold transition-all duration-100 cursor-pointer ${
                              active
                                ? "bg-black text-white shadow-[3px_3px_0_#2196F3]"
                                : "bg-[#FFFFFF] text-black hover:bg-[#FFEB3B]"
                            }`}
                          >
                            <span className="truncate">{meta.name}</span>
                            {configured && (
                              <span className="w-2.5 h-2.5 rounded-none border border-black bg-[#4CAF50] shrink-0 ml-1" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Selected Provider Config */}
                  <div className="p-4 rounded-none border-[3px] border-black shadow-[5px_5px_0_#000] bg-[#FFFFFF] text-black space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-medium">{activeMeta.name}</h3>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {activeMeta.description}
                        </p>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs text-[var(--text-secondary)] mb-1.5">
                        API Key
                      </label>
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <input
                            type={showKey ? "text" : "password"}
                            value={activeCfg.apiKey}
                            onChange={(e) =>
                              updateProviderConfig(activePid, {
                                apiKey: e.target.value,
                              })
                            }
                            placeholder={activeMeta.keyPlaceholder}
                            className="w-full px-3 py-2 pr-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] font-mono text-xs focus:outline-none focus:border-[var(--border-strong)]"
                          />
                          <button
                            type="button"
                            aria-label={showKey ? "Hide API key" : "Show API key"}
                            onClick={() => setShowKey((v) => !v)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            {showKey ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={handleTest}
                          disabled={testing}
                          className="px-4 py-2 rounded-none nb-button text-xs uppercase tracking-wider disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                        >
                          {testing && (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          )}
                          <span>Test</span>
                        </button>
                      </div>
                      {testResult && (
                        <div className="mt-2 flex items-center gap-1.5 text-xs">
                          {testResult.ok ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--text-primary)] shrink-0" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                          )}
                          <span
                            className={
                              testResult.ok
                                ? "text-[var(--text-primary)]"
                                : "text-[var(--text-secondary)]"
                            }
                          >
                            {testResult.message}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-[var(--text-secondary)] mb-1.5">
                          Model
                        </label>
                        <select
                          value={
                            activeMeta.models.some(
                              (m) => m.id === activeCfg.selectedModel
                            )
                              ? activeCfg.selectedModel
                              : "__custom__"
                          }
                          onChange={(e) => {
                            if (e.target.value !== "__custom__") {
                              updateProviderConfig(activePid, {
                                selectedModel: e.target.value,
                              });
                            }
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs focus:outline-none focus:border-[var(--border-strong)]"
                        >
                          {activeMeta.models.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.label} {m.context ? `(${m.context})` : ""}
                            </option>
                          ))}
                          <option value="__custom__">Custom model ID...</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs text-[var(--text-secondary)] mb-1.5">
                          Model ID (Editable)
                        </label>
                        <input
                          type="text"
                          value={activeCfg.selectedModel}
                          onChange={(e) =>
                            updateProviderConfig(activePid, {
                              selectedModel: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] font-mono text-xs focus:outline-none focus:border-[var(--border-strong)]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs text-[var(--text-secondary)] mb-1.5">
                        Base URL
                      </label>
                      <input
                        type="text"
                        value={activeCfg.baseUrl || activeMeta.defaultBaseUrl}
                        onChange={(e) =>
                          updateProviderConfig(activePid, {
                            baseUrl: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] font-mono text-xs focus:outline-none focus:border-[var(--border-strong)]"
                      />
                    </div>

                    {activePid === "ibm" && (
                      <div>
                        <label className="block text-xs text-[var(--text-secondary)] mb-1.5">
                          watsonx.ai Project ID
                        </label>
                        <input
                          type="text"
                          value={activeCfg.projectId || ""}
                          onChange={(e) =>
                            updateProviderConfig(activePid, {
                              projectId: e.target.value,
                            })
                          }
                          placeholder="Required for IBM Cloud watsonx.ai endpoints"
                          className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] font-mono text-xs focus:outline-none focus:border-[var(--border-strong)]"
                        />
                      </div>
                    )}
                  </div>

                  {/* Privacy Toggle */}
                  <label className="flex items-center justify-between p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <Shield className="w-4 h-4 text-[var(--text-secondary)]" />
                      <div>
                        <div className="text-xs font-medium">
                          Session-only API keys
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          Store keys in sessionStorage so they clear when you close the tab.
                        </div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.sessionOnlyKeys}
                      onChange={(e) => setSessionOnlyKeys(e.target.checked)}
                      className="accent-white w-4 h-4"
                    />
                  </label>
                </>
              )}

              {tab === "persona" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(Object.keys(PERSONAS) as PersonaId[]).map((pid) => {
                      const p = PERSONAS[pid];
                      const active = settings.persona === pid;
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => setPersona(pid)}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            active
                              ? "border-[var(--text-primary)] bg-[var(--bg-elevated)]"
                              : "border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
                          }`}
                        >
                          <div className="text-xs font-semibold">{p.label}</div>
                          <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                            {p.description}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1.5">
                      Custom System Prompt (used when &quot;Custom&quot; persona is active)
                    </label>
                    <textarea
                      rows={4}
                      value={settings.customSystemPrompt}
                      onChange={(e) => setCustomSystemPrompt(e.target.value)}
                      placeholder="You are a concise, witty assistant..."
                      className="w-full p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-xs focus:outline-none focus:border-[var(--border-strong)]"
                    />
                  </div>
                </div>
              )}

              {tab === "voice" && (
                <div className="space-y-4">
                  <label className="flex items-center justify-between p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <Volume2 className="w-4 h-4 text-[var(--text-secondary)]" />
                      <div>
                        <div className="text-xs font-medium">
                          Auto-speak AI replies in text chat
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          Automatically read new assistant responses aloud.
                        </div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.voice.autoSpeak}
                      onChange={(e) =>
                        updateVoiceSettings({ autoSpeak: e.target.checked })
                      }
                      className="accent-white w-4 h-4"
                    />
                  </label>

                  <div className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]">
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span>Speech Rate</span>
                      <span className="font-mono">
                        {settings.voice.speechRate.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.7"
                      max="1.6"
                      step="0.05"
                      value={settings.voice.speechRate}
                      onChange={(e) =>
                        updateVoiceSettings({
                          speechRate: parseFloat(e.target.value),
                        })
                      }
                      className="w-full accent-white"
                    />
                  </div>
                </div>
              )}

              {tab === "data" && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={handleExport}
                      className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-primary)] text-xs cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export Chats (JSON)</span>
                    </button>

                    <input
                      ref={importInputRef}
                      type="file"
                      accept=".json"
                      className="hidden"
                      onChange={handleImport}
                    />
                    <button
                      type="button"
                      onClick={() => importInputRef.current?.click()}
                      className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-primary)] text-xs cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Import Backup</span>
                    </button>
                  </div>

                  <div className="pt-3 border-t border-[var(--border-subtle)]">
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          confirm(
                            "Delete all local conversations? This cannot be undone."
                          )
                        ) {
                          clearAllConversations();
                        }
                      }}
                      className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--text-primary)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear All Conversations</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
