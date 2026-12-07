"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Database, Loader2, RefreshCw, Save, Trash2, X } from "lucide-react";
import { useChatStore } from "@/store/chatStore";
import { generateMemorySheet } from "@/lib/memorySheet";

export function MemorySheetModal() {
  const open = useChatStore((s) => s.memorySheetOpen);
  const setOpen = useChatStore((s) => s.setMemorySheetOpen);
  const activeConversationId = useChatStore((s) => s.activeConversationId);
  const conversations = useChatStore((s) => s.conversations);
  const settings = useChatStore((s) => s.settings);
  const updateConversationMemory = useChatStore(
    (s) => s.updateConversationMemory
  );

  const conv = conversations.find((c) => c.id === activeConversationId);
  const [draft, setDraft] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (open && conv) {
      setDraft(conv.memorySheet || "");
      setError(null);
      setSavedNotice(false);
    }
  }, [open, conv]);

  const handleSave = () => {
    if (!conv) return;
    updateConversationMemory(conv.id, draft);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleRefresh = async () => {
    if (!conv) return;
    setRefreshing(true);
    setError(null);
    try {
      const updated = await generateMemorySheet({
        existingSheet: draft,
        messages: conv.messages,
        settings,
      });
      setDraft(updated);
      updateConversationMemory(conv.id, updated);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to refresh Data Sheet"
      );
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <AnimatePresence>
      {open && conv && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        >
          <motion.div
            initial={{ scale: 0.98, opacity: 0, y: 6 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.98, opacity: 0, y: 6 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-sm border border-[var(--border-strong)] shadow-[0_12px_36px_rgba(0,0,0,0.35)] bg-[var(--bg-primary)] text-[var(--text-primary)] overflow-hidden flex flex-col max-h-[86vh]"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] film-leak">
              <div className="flex items-center gap-2.5">
                <Database className="w-5 h-5 text-[var(--border-strong)]" />
                <div>
                  <h2 className="text-base font-normal tracking-tight text-[var(--text-primary)]">
                    Conversation Data Sheet
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Stored for this chat only — sent instead of full history to save tokens.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close Data Sheet"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-sm border border-[var(--border-subtle)] bg-[#E8B4B8] text-[#4E342E] hover:border-[var(--border-strong)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4 overflow-y-auto">
              <textarea
                rows={11}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="No facts saved yet. Chat a few turns (auto-updates at 6+ messages) or click 'Refresh with AI' to summarize key facts."
                className="w-full p-3.5 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-elevated)] font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[#4A7B7C] leading-relaxed"
              />

              {error && (
                <div className="p-3 rounded-sm border border-[#8B4513] bg-[#E8B4B8] text-[#4E342E] text-xs">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRefresh}
                    disabled={refreshing || conv.messages.length === 0}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-sm border border-[var(--border-subtle)] bg-[#D4A574] text-[#4E342E] text-xs uppercase tracking-wider hover:border-[var(--border-strong)] disabled:opacity-40 cursor-pointer"
                  >
                    {refreshing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    <span>Refresh with AI</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDraft("");
                      updateConversationMemory(conv.id, "");
                    }}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[#E8B4B8] hover:text-[#4E342E] text-[var(--text-primary)] text-xs uppercase tracking-wider cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleSave}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-sm film-button text-xs uppercase tracking-wider cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savedNotice ? "Saved!" : "Save"}</span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
