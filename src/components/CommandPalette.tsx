"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AudioLines,
  KeyRound,
  MessageSquare,
  Moon,
  Plus,
  Search,
  Sun,
} from "lucide-react";
import { useChatStore } from "@/store/chatStore";
import { PROVIDERS } from "@/lib/providers";
import { ProviderId } from "@/types/chat";

export function CommandPalette() {
  const open = useChatStore((s) => s.commandPaletteOpen);
  const setOpen = useChatStore((s) => s.setCommandPaletteOpen);
  const conversations = useChatStore((s) => s.conversations);
  const selectConversation = useChatStore((s) => s.selectConversation);
  const setSettingsOpen = useChatStore((s) => s.setSettingsOpen);
  const setVoiceOverlayOpen = useChatStore((s) => s.setVoiceOverlayOpen);
  const setActiveProvider = useChatStore((s) => s.setActiveProvider);
  const theme = useChatStore((s) => s.settings.theme);
  const setTheme = useChatStore((s) => s.setTheme);

  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!useChatStore.getState().commandPaletteOpen);
      } else if (
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "o"
      ) {
        e.preventDefault();
        selectConversation(null);
      } else if (e.key === "Escape" && useChatStore.getState().commandPaletteOpen) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setOpen, selectConversation]);

  const q = query.toLowerCase().trim();

  const actions = [
    {
      id: "new-chat",
      label: "New Conversation",
      icon: <Plus className="w-4 h-4" />,
      run: () => selectConversation(null),
    },
    {
      id: "voice-mode",
      label: "Open Live Voice Mode",
      icon: <AudioLines className="w-4 h-4" />,
      run: () => setVoiceOverlayOpen(true),
    },
    {
      id: "settings",
      label: "Configure API Keys (BYOK)",
      icon: <KeyRound className="w-4 h-4" />,
      run: () => setSettingsOpen(true),
    },
    {
      id: "theme",
      label:
        theme === "dark" ? "Switch to Stark Light" : "Switch to Obsidian Dark",
      icon:
        theme === "dark" ? (
          <Sun className="w-4 h-4" />
        ) : (
          <Moon className="w-4 h-4" />
        ),
      run: () => setTheme(theme === "dark" ? "light" : "dark"),
    },
    ...(Object.keys(PROVIDERS) as ProviderId[]).map((pid) => ({
      id: `provider-${pid}`,
      label: `Switch Provider: ${PROVIDERS[pid].name}`,
      icon: <KeyRound className="w-4 h-4" />,
      run: () => setActiveProvider(pid),
    })),
  ].filter((a) => a.label.toLowerCase().includes(q));

  const matchingChats = conversations
    .filter((c) => c.title.toLowerCase().includes(q))
    .slice(0, 6);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center pt-[14vh] p-4"
        >
          <motion.div
            initial={{ scale: 0.98, opacity: 0, y: -6 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.98, opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-sm border border-[var(--border-strong)] shadow-[0_12px_36px_rgba(0,0,0,0.35)] bg-[var(--bg-primary)] text-[var(--text-primary)] overflow-hidden"
          >
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
              <Search className="w-4 h-4 text-[var(--text-secondary)]" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a command, provider, or chat..."
                aria-label="Command search"
                className="w-full bg-transparent text-sm text-[var(--text-primary)] focus:outline-none placeholder:text-[var(--text-secondary)]"
              />
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]">
                ESC
              </span>
            </div>

            <div className="max-h-[340px] overflow-y-auto p-2 space-y-1">
              {actions.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    a.run();
                    setOpen(false);
                    setQuery("");
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-sm border border-transparent hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] text-xs text-[var(--text-primary)] text-left transition-colors duration-200 cursor-pointer"
                >
                  <span className="text-[var(--border-strong)]">{a.icon}</span>
                  <span>{a.label}</span>
                </button>
              ))}

              {matchingChats.length > 0 && (
                <div className="pt-2 mt-2 border-t border-[var(--border-subtle)]">
                  <div className="px-3 py-1 text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)]">
                    Conversations
                  </div>
                  {matchingChats.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        selectConversation(c.id);
                        setOpen(false);
                        setQuery("");
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-sm border border-transparent hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] text-xs text-[var(--text-primary)] text-left transition-colors duration-200 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-[var(--border-strong)]" />
                      <span className="truncate">{c.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
