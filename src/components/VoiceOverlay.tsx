"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, MicOff, Square, X } from "lucide-react";
import { useChatStore } from "@/store/chatStore";
import { buildSystemPrompt, PROVIDERS } from "@/lib/providers";
import { buildContextWindow } from "@/lib/memorySheet";
import { getSupabaseClient } from "@/lib/supabase";
import { OrbState, VoiceOrb } from "./VoiceOrb";

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function VoiceOverlay() {
  const voiceOverlayOpen = useChatStore((s) => s.voiceOverlayOpen);
  const setVoiceOverlayOpen = useChatStore((s) => s.setVoiceOverlayOpen);
  const settings = useChatStore((s) => s.settings);
  const activeConversationId = useChatStore((s) => s.activeConversationId);
  const conversations = useChatStore((s) => s.conversations);
  const createConversation = useChatStore((s) => s.createConversation);
  const addMessage = useChatStore((s) => s.addMessage);
  const updateMessage = useChatStore((s) => s.updateMessage);
  const user = useChatStore((s) => s.user);
  const useHostedCredits = useChatStore((s) => s.useHostedCredits);
  const hostedModel = useChatStore((s) => s.hostedModel);
  const refreshCredits = useChatStore((s) => s.refreshCredits);

  const [orbState, setOrbState] = useState<OrbState>("idle");
  const [audioLevel, setAudioLevel] = useState(0);
  const [transcript, setTranscript] = useState("");
  const [replyCaption, setReplyCaption] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);

  const stopAudioMeter = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      audioCtxRef.current.close().catch(() => {});
    }
    audioCtxRef.current = null;
    setAudioLevel(0);
  }, []);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore
    }
    recognitionRef.current = null;
  }, []);

  const speakReply = useCallback(
    (text: string, onDone: () => void) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        onDone();
        return;
      }
      window.speechSynthesis.cancel();
      const clean = text.replace(/<think>[\s\S]*?<\/think>/g, "").replace(/[*_`#]/g, "");
      const utter = new SpeechSynthesisUtterance(clean);
      utter.rate = settings.voice.speechRate || 1.05;
      utter.onstart = () => setOrbState("speaking");
      utter.onend = () => {
        setOrbState("idle");
        onDone();
      };
      utter.onerror = () => {
        setOrbState("idle");
        onDone();
      };
      window.speechSynthesis.speak(utter);
    },
    [settings.voice.speechRate]
  );

  const startListening = useCallback(async () => {
    if (muted) return;
    setErrorMsg(null);
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec =
      win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setErrorMsg(
        "Voice recognition requires Chrome, Edge, or Safari with SpeechRecognition support."
      );
      return;
    }

    // Start mic meter for orb reactivity
    try {
      if (!streamRef.current) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        const ctx = new AudioContext();
        audioCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / data.length / 128;
          setAudioLevel(Math.min(1, avg));
          rafRef.current = requestAnimationFrame(tick);
        };
        tick();
      }
    } catch {
      // Mic meter optional if permission denied
    }

    const rec = new SpeechRec();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = "en-US";

    let finalStr = "";
    rec.onresult = (event) => {
      let interim = "";
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) {
          finalStr += res[0].transcript;
        } else {
          interim += res[0].transcript;
        }
      }
      setTranscript((finalStr || interim).trim());
    };

    rec.onerror = (e) => {
      if (e.error !== "aborted" && e.error !== "no-speech") {
        setErrorMsg(`Mic error: ${e.error}`);
      }
      setOrbState("idle");
    };

    rec.onend = () => {
      const spoken = finalStr.trim();
      if (spoken) {
        void sendVoiceQuery(spoken);
      } else {
        setOrbState("idle");
      }
    };

    recognitionRef.current = rec;
    setOrbState("listening");
    rec.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [muted]);

  const sendVoiceQuery = async (spokenText: string) => {
    setOrbState("thinking");
    setReplyCaption("");

    const activePid = settings.activeProvider;
    const cfg = settings.providers[activePid];
    const meta = PROVIDERS[activePid];
    const hasPersonalKey =
      Boolean(cfg.apiKey?.trim()) || activePid === "custom";
    const usingHosted = !hasPersonalKey && useHostedCredits;

    if (!hasPersonalKey && !usingHosted) {
      setErrorMsg(`No API key set for ${meta.name}. Open Settings to add one.`);
      setOrbState("idle");
      return;
    }

    if (usingHosted && !user) {
      setErrorMsg(
        "Sign in to use free IBM Granite tokens, or add your own API key."
      );
      setOrbState("idle");
      return;
    }

    const convId = activeConversationId || createConversation();
    addMessage(convId, {
      id: crypto.randomUUID(),
      role: "user",
      content: spokenText,
      createdAt: Date.now(),
    });

    const assistantId = crypto.randomUUID();
    addMessage(convId, {
      id: assistantId,
      role: "assistant",
      content: "",
      createdAt: Date.now(),
      model: cfg.selectedModel,
      provider: activePid,
      isStreaming: true,
    });

    const conv = useChatStore
      .getState()
      .conversations.find((c) => c.id === convId);
    const { memoryPrompt, recentMessages } = buildContextWindow(
      conv?.messages || [],
      conv?.memorySheet
    );
    const history = [
      ...recentMessages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
    ];

    const controller = new AbortController();
    abortRef.current = controller;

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
          apiKey: cfg.apiKey,
          baseUrl: cfg.baseUrl || meta.defaultBaseUrl,
          projectId: cfg.projectId,
          model: usingHosted ? hostedModel : cfg.selectedModel,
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
        const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(err.error || "Request failed");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let fullReply = "";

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
            if (parsed.text) {
              fullReply += parsed.text;
              setReplyCaption(fullReply);
              updateMessage(convId, assistantId, { content: fullReply });
            }
          } catch {
            // Ignore partial JSON
          }
        }
      }

      updateMessage(convId, assistantId, { isStreaming: false });
      if (usingHosted) {
        void refreshCredits();
      }
      speakReply(fullReply, () => {
        if (!muted && useChatStore.getState().voiceOverlayOpen) {
          void startListening();
        }
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Voice request failed";
      updateMessage(convId, assistantId, { isStreaming: false, error: msg });
      setErrorMsg(msg);
      setOrbState("idle");
    }
  };

  useEffect(() => {
    if (voiceOverlayOpen) {
      setTranscript("");
      setReplyCaption("");
      setErrorMsg(null);
      void startListening();
    } else {
      stopListening();
      stopAudioMeter();
      abortRef.current?.abort();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setOrbState("idle");
    }
    return () => {
      stopListening();
      stopAudioMeter();
    };
  }, [voiceOverlayOpen, startListening, stopListening, stopAudioMeter]);

  const handleInterrupt = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    abortRef.current?.abort();
    stopListening();
    setOrbState("idle");
    if (!muted) {
      void startListening();
    }
  };

  return (
    <AnimatePresence>
      {voiceOverlayOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-[var(--bg-primary)]/95 backdrop-blur-md flex flex-col items-center justify-between p-6"
        >
          {/* Top Bar */}
          <div className="w-full max-w-2xl flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-[var(--text-secondary)]">
              <span className="w-2 h-2 rounded-full bg-[var(--text-primary)] animate-pulse" />
              <span>Voice Mode · {orbState}</span>
            </div>
            <button
              type="button"
              onClick={() => setVoiceOverlayOpen(false)}
              aria-label="Close voice mode"
              className="p-2 rounded-sm border border-[var(--border-subtle)] bg-[#E8B4B8] text-[#4E342E] hover:border-[#8B4513] transition-colors duration-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Center Orb & Captions */}
          <div className="flex flex-col items-center text-center max-w-xl space-y-6">
            <VoiceOrb
              state={orbState}
              audioLevel={audioLevel}
              size={240}
              onClick={handleInterrupt}
            />

            <div className="min-h-[80px] space-y-2 px-4">
              {transcript && (
                <p className="text-sm text-[var(--text-secondary)]">
                  &ldquo;{transcript}&rdquo;
                </p>
              )}
              {replyCaption && (
                <p className="text-base font-medium text-[var(--text-primary)] line-clamp-4">
                  {replyCaption.replace(/<think>[\s\S]*?<\/think>/g, "")}
                </p>
              )}
              {errorMsg && (
                <p className="text-xs font-mono text-[var(--text-secondary)]">
                  {errorMsg}
                </p>
              )}
              {!transcript && !replyCaption && !errorMsg && (
                <p className="text-sm text-[var(--text-muted)]">
                  {orbState === "listening"
                    ? "Listening... speak naturally"
                    : "Tap the orb to start speaking"}
                </p>
              )}
            </div>
          </div>

          {/* Bottom Controls */}
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                const nextMuted = !muted;
                setMuted(nextMuted);
                if (nextMuted) {
                  stopListening();
                  setOrbState("idle");
                } else {
                  void startListening();
                }
              }}
              className={`p-4 rounded-full border border-[var(--border-strong)] transition-colors duration-200 cursor-pointer ${
                muted
                  ? "bg-[#E8B4B8] text-[#4E342E]"
                  : "bg-[#D4A574] text-[#4E342E]"
              }`}
              aria-label={muted ? "Unmute microphone" : "Mute microphone"}
              title={muted ? "Unmute mic" : "Mute mic"}
            >
              {muted ? (
                <MicOff className="w-5 h-5" />
              ) : (
                <Mic className="w-5 h-5" />
              )}
            </button>

            <button
              type="button"
              onClick={handleInterrupt}
              className="px-5 py-3.5 rounded-sm film-button text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Interrupt / Tap to Talk</span>
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
