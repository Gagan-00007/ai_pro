"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, MotionConfig } from "framer-motion";
import {
  Command,
  Database,
  Download,
  KeyRound,
  LogIn,
  PanelLeft,
  Sparkles,
} from "lucide-react";
import { useChatStore } from "@/store/chatStore";
import {
  buildSystemPrompt,
  estimateTokens,
  PROVIDERS,
} from "@/lib/providers";
import { Attachment } from "@/types/chat";
import { Sidebar } from "./Sidebar";
import { Composer } from "./Composer";
import { MessageItem } from "./MessageItem";
import { SettingsModal } from "./SettingsModal";
import { VoiceOverlay } from "./VoiceOverlay";
import { CommandPalette } from "./CommandPalette";
import { ArtifactPreview } from "./ArtifactPreview";
import { AuthModal } from "./AuthModal";
import { MemorySheetModal } from "./MemorySheetModal";
import { GrokLogo } from "./GrokLogo";
import { getSupabaseClient } from "@/lib/supabase";
import { buildContextWindow, generateMemorySheet } from "@/lib/memorySheet";

const STARTER_CHIPS = [
  "Explain quantum computing like I'm a senior engineer",
  "Write a sleek monochrome landing page in HTML",
  "Compare Rust vs Go for high-concurrency backends",
  "Give me 5 contrarian product ideas for 2027",
];

export function ChatApp() {
  const hydrate = useChatStore((s) => s.hydrate);
  const hydrated = useChatStore((s) => s.hydrated);
  const conversations = useChatStore((s) => s.conversations);
  const activeConversationId = useChatStore((s) => s.activeConversationId);
  const settings = useChatStore((s) => s.settings);
  const sidebarOpen = useChatStore((s) => s.sidebarOpen);
  const setSidebarOpen = useChatStore((s) => s.setSidebarOpen);
  const setSettingsOpen = useChatStore((s) => s.setSettingsOpen);
  const setCommandPaletteOpen = useChatStore((s) => s.setCommandPaletteOpen);
  const createConversation = useChatStore((s) => s.createConversation);
  const setUser = useChatStore((s) => s.setUser);
  const user = useChatStore((s) => s.user);
  const tokenBalance = useChatStore((s) => s.tokenBalance);
  const hostedAvailable = useChatStore((s) => s.hostedAvailable);
  const hostedModel = useChatStore((s) => s.hostedModel);
  const useHostedCredits = useChatStore((s) => s.useHostedCredits);
  const refreshCredits = useChatStore((s) => s.refreshCredits);
  const setAuthModalOpen = useChatStore((s) => s.setAuthModalOpen);
  const setMemorySheetOpen = useChatStore((s) => s.setMemorySheetOpen);
  const updateConversationMemory = useChatStore(
    (s) => s.updateConversationMemory
  );
  const addMessage = useChatStore((s) => s.addMessage);
  const updateMessage = useChatStore((s) => s.updateMessage);
  const truncateFromMessage = useChatStore((s) => s.truncateFromMessage);

  const [isStreaming, setIsStreaming] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        void setUser({
          id: data.session.user.id,
          email: data.session.user.email,
        });
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        void setUser({
          id: session.user.id,
          email: session.user.email,
        });
      } else {
        void setUser(null);
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [setUser]);

  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    root.classList.remove("dark", "light");
    root.classList.add(settings.theme);
  }, [settings.theme, hydrated]);

  const activeConversation = conversations.find(
    (c) => c.id === activeConversationId
  );
  const messages = activeConversation?.messages || [];
  const isHero = messages.length === 0;

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, messages[messages.length - 1]?.content]);

  const handleSpeak = useCallback(
    (text: string, messageId: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        return;
      }
      if (speakingId === messageId) {
        window.speechSynthesis.cancel();
        setSpeakingId(null);
        return;
      }
      window.speechSynthesis.cancel();
      const clean = text.replace(/[*_`#]/g, "");
      const utter = new SpeechSynthesisUtterance(clean);
      utter.rate = settings.voice.speechRate || 1.05;
      utter.onend = () => setSpeakingId(null);
      utter.onerror = () => setSpeakingId(null);
      setSpeakingId(messageId);
      window.speechSynthesis.speak(utter);
    },
    [speakingId, settings.voice.speechRate]
  );

  const runCompletion = async (convId: string) => {
    const activePid = settings.activeProvider;
    const cfg = settings.providers[activePid];
    const meta = PROVIDERS[activePid];
    const hasPersonalKey =
      Boolean(cfg.apiKey?.trim()) || activePid === "custom";
    const usingHosted = !hasPersonalKey && useHostedCredits;

    if (!hasPersonalKey && !usingHosted) {
      setSettingsOpen(true);
      addMessage(convId, {
        id: crypto.randomUUID(),
        role: "assistant",
        content: "",
        createdAt: Date.now(),
        error: `Please add your ${meta.name} API key in Settings to start chatting.`,
      });
      return;
    }

    if (usingHosted && !user) {
      setAuthModalOpen(true);
      addMessage(convId, {
        id: crypto.randomUUID(),
        role: "assistant",
        content: "",
        createdAt: Date.now(),
        error:
          "Sign in to use your free IBM Granite token credits, or add your own API key in Settings.",
      });
      return;
    }

    const conv = useChatStore
      .getState()
      .conversations.find((c) => c.id === convId);
    const { memoryPrompt, recentMessages } = buildContextWindow(
      conv?.messages || [],
      conv?.memorySheet
    );
    const history = recentMessages.map((m) => ({
      role: m.role,
      content: m.content,
      attachments: m.attachments,
    }));

    const assistantId = crypto.randomUUID();
    addMessage(convId, {
      id: assistantId,
      role: "assistant",
      content: "",
      createdAt: Date.now(),
      model: usingHosted ? hostedModel : cfg.selectedModel,
      provider: usingHosted ? "ibm" : activePid,
      isStreaming: true,
    });

    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);

    let fullText = "";
    let fullReasoning = "";

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (usingHosted) {
        const sb = getSupabaseClient();
        const session = sb ? (await sb.auth.getSession()).data.session : null;
        if (session?.access_token) {
          headers["Authorization"] = `Bearer ${session.access_token}`;
        }
      }

      const res = await fetch("/api/chat", {
        method: "POST",
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          provider: activePid,
          apiKey: cfg.apiKey.trim(),
          baseUrl: cfg.baseUrl?.trim() || meta.defaultBaseUrl,
          projectId: cfg.projectId?.trim(),
          model: cfg.selectedModel,
          useHosted: usingHosted,
          messages: history,
          systemPrompt:
            buildSystemPrompt(
              settings.persona,
              settings.customSystemPrompt,
              settings.mode
            ) + memoryPrompt,
        }),
      });

      if (!res.ok || !res.body) {
        const errData = await res
          .json()
          .catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(errData.error || `Request failed (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const parsed = JSON.parse(payload);
            if (parsed.reasoning) {
              fullReasoning += parsed.reasoning;
            }
            if (parsed.text) {
              fullText += parsed.text;
            }
            updateMessage(convId, assistantId, {
              content: fullText,
              reasoning: fullReasoning || undefined,
              tokenEstimate: estimateTokens(fullText + fullReasoning),
            });
          } catch {
            // Ignore partial JSON
          }
        }
      }

      updateMessage(convId, assistantId, {
        isStreaming: false,
        tokenEstimate: estimateTokens(fullText + fullReasoning),
      });

      if (usingHosted) {
        void refreshCredits();
      }

      if (settings.voice.autoSpeak && fullText) {
        const cleanAnswer = fullText
          .replace(/<think>[\s\S]*?<\/think>/g, "")
          .trim();
        if (cleanAnswer) handleSpeak(cleanAnswer, assistantId);
      }

      // Auto-update per-conversation Data Sheet every 4 messages starting at 6
      const latestConv = useChatStore
        .getState()
        .conversations.find((c) => c.id === convId);
      if (
        latestConv &&
        latestConv.messages.length >= 6 &&
        latestConv.messages.length % 4 === 2
      ) {
        void generateMemorySheet({
          existingSheet: latestConv.memorySheet || "",
          messages: latestConv.messages,
          settings,
        })
          .then((sheet) => {
            if (sheet) updateConversationMemory(convId, sheet);
          })
          .catch(() => {
            // Non-blocking background memory update
          });
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        updateMessage(convId, assistantId, { isStreaming: false });
      } else {
        const msg = err instanceof Error ? err.message : "Unknown error";
        updateMessage(convId, assistantId, {
          isStreaming: false,
          error: msg,
        });
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleSend = async (text: string, attachments: Attachment[]) => {
    const convId = activeConversationId || createConversation();
    addMessage(convId, {
      id: crypto.randomUUID(),
      role: "user",
      content: text,
      attachments: attachments.length > 0 ? attachments : undefined,
      createdAt: Date.now(),
    });
    await runCompletion(convId);
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
  };

  const handleRegenerate = async () => {
    if (!activeConversation || isStreaming) return;
    const last = activeConversation.messages[activeConversation.messages.length - 1];
    if (last && last.role === "assistant") {
      truncateFromMessage(activeConversation.id, last.id);
      await runCompletion(activeConversation.id);
    }
  };

  const exportMarkdown = () => {
    if (!activeConversation) return;
    const md = activeConversation.messages
      .map(
        (m) =>
          `### ${m.role === "user" ? "User" : "Assistant"}\n\n${m.content}\n`
      )
      .join("\n---\n\n");
    const blob = new Blob([`# ${activeConversation.title}\n\n${md}`], {
      type: "text/markdown",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeConversation.title.slice(0, 30).replace(/[^a-z0-9]/gi, "_")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activePid = settings.activeProvider;
  const activeCfg = settings.providers[activePid];
  const hasKey =
    Boolean(activeCfg?.apiKey?.trim()) || activePid === "custom";
  const usingHosted = !hasKey && useHostedCredits;

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-screen w-screen overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)]">
        <Sidebar />

        <main className="flex-1 flex flex-col min-w-0 h-full relative">
          {/* Top Bar */}
          <header className="h-16 shrink-0 px-5 flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] film-leak z-20">
            <div className="flex items-center gap-3">
              {!sidebarOpen && (
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  aria-label="Open sidebar"
                  title="Open sidebar"
                  className="p-2 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors duration-200 cursor-pointer"
                >
                  <PanelLeft className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors duration-200 text-xs cursor-pointer"
              >
                <span className="uppercase tracking-wider font-medium">
                  {usingHosted ? "Granite" : PROVIDERS[activePid].shortName}
                </span>
                <span className="text-[var(--text-muted)]">/</span>
                <span className="font-mono max-w-[140px] sm:max-w-[220px] truncate text-[var(--text-secondary)]">
                  {usingHosted ? hostedModel : activeCfg?.selectedModel}
                </span>
              </button>

              {usingHosted && user && tokenBalance !== null && (
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  title="Remaining free IBM Granite tokens (click to add your own key)"
                  className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm border border-[var(--border-strong)] text-xs font-mono transition-colors duration-200 cursor-pointer ${
                    tokenBalance > 0
                      ? "bg-[#4A7B7C] text-white"
                      : "bg-[#E8B4B8] text-[#4E342E]"
                  }`}
                >
                  <span>{tokenBalance.toLocaleString()} TOK</span>
                </button>
              )}

              {!hasKey && (!user || !hostedAvailable) && (
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-sm film-button text-xs uppercase tracking-wider cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Add API Key</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              {!user && (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-sm film-button text-xs uppercase tracking-wider cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In</span>
                </button>
              )}
              {!isHero && (
                <>
                  <button
                    type="button"
                    onClick={() => setMemorySheetOpen(true)}
                    aria-label="Conversation Data Sheet"
                    title="Conversation Data Sheet (Memory)"
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm border border-[var(--border-subtle)] text-[#4E342E] hover:border-[var(--border-strong)] transition-colors duration-200 text-xs cursor-pointer ${
                      activeConversation?.memorySheet
                        ? "bg-[#D4A574]"
                        : "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                    }`}
                  >
                    <Database className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Data Sheet</span>
                  </button>
                  <button
                    type="button"
                    onClick={exportMarkdown}
                    aria-label="Export chat as Markdown"
                    title="Export chat as Markdown"
                    className="p-2 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors duration-200 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                aria-label="Open Command Palette"
                title="Command Palette (Ctrl+K)"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors duration-200 text-xs cursor-pointer"
              >
                <Command className="w-3.5 h-3.5" />
                <span className="hidden sm:inline font-mono text-[11px]">K</span>
              </button>
            </div>
          </header>

          {/* Chat Area */}
          {isHero ? (
            <div className="flex-1 flex flex-col items-center justify-center px-6 pb-12 overflow-y-auto fade-in">
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: "easeOut" }}
                className="flex flex-col items-center text-center mb-8"
              >
                <div className="photo w-16 h-16 bg-[#F5E6C8] text-[#4E342E] flex items-center justify-center mb-5 p-2">
                  <GrokLogo size={26} />
                </div>
                <span className="text-[11px] font-mono uppercase tracking-[0.18em] px-2.5 py-1 border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] mb-3">
                  Analog Film AI Studio
                </span>
                <h1 className="text-3xl sm:text-5xl font-normal tracking-tight mb-3">
                  What&apos;s on your{" "}
                  <span className="italic underline decoration-[#4A7B7C] decoration-2 underline-offset-4">
                    mind?
                  </span>
                </h1>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-md">
                  Warm analog workspace. Bring your own API key, type or speak
                  in real time.
                </p>
              </motion.div>

              <Composer
                isHero={true}
                isStreaming={isStreaming}
                onSend={handleSend}
                onStop={handleStop}
              />

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.15, duration: 0.45 }}
                className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full max-w-2xl"
              >
                {STARTER_CHIPS.map((chip, idx) => {
                  const chipColors = [
                    "bg-[#FBF4E4]",
                    "bg-[#E8B4B8]/60",
                    "bg-[#D4A574]/45",
                    "bg-[#EFE0BE]",
                  ];
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => void handleSend(chip, [])}
                      className={`film-card film-leak flex items-start gap-2.5 p-3.5 rounded-sm text-[#4E342E] text-left text-xs cursor-pointer ${
                        chipColors[idx % chipColors.length]
                      }`}
                    >
                      <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-[#8B4513]" />
                      <span>{chip}</span>
                    </button>
                  );
                })}
              </motion.div>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-8 fade-in">
                <div className="max-w-3xl mx-auto">
                  {messages.map((msg, idx) => (
                    <MessageItem
                      key={msg.id}
                      message={msg}
                      isLast={idx === messages.length - 1}
                      onRegenerate={handleRegenerate}
                      onSpeak={handleSpeak}
                      speakingId={speakingId}
                    />
                  ))}
                  <div ref={scrollEndRef} />
                </div>
              </div>

              <div className="shrink-0 px-4 sm:px-6 pb-5 pt-3 border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
                <Composer
                  isHero={false}
                  isStreaming={isStreaming}
                  onSend={handleSend}
                  onStop={handleStop}
                />
              </div>
            </>
          )}
        </main>

        <ArtifactPreview />
        <SettingsModal />
        <VoiceOverlay />
        <CommandPalette />
        <AuthModal />
        <MemorySheetModal />
      </div>
    </MotionConfig>
  );
}
