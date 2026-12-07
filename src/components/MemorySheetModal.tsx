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
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-none border-[4px] border-black shadow-[8px_8px_0_#000] bg-[#FFFBEB] text-black overflow-hidden flex flex-col max-h-[86vh]"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b-[3px] border-black bg-[#FFEB3B]">
              <div className="flex items-center gap-2.5">
                <Database className="w-5 h-5" />
                <div>
                  <h2 className="text-base font-bold tracking-tight">
                    Conversation Data Sheet
                  </h2>
                  <p className="text-xs font-medium text-black">
                    Stored for this chat only — sent instead of full history to save tokens.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close Data Sheet"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-none border-[2px] border-black bg-[#FF5252] text-black nb-press cursor-pointer"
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
                className="w-full p-3.5 rounded-none border-[3px] border-black bg-[#FFFFFF] font-mono text-xs text-black placeholder:text-[#4B5563] focus:outline-none leading-relaxed"
              />

              {error && (
                <div className="p-3 border-[2px] border-black bg-[#FF5252] text-black text-xs font-bold">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRefresh}
                    disabled={refreshing || conv.messages.length === 0}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-none border-[2px] border-black bg-[#2196F3] text-black text-xs font-bold uppercase tracking-wider nb-press disabled:opacity-40 cursor-pointer"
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
                    className="flex items-center gap-1.5 px-3 py-2 rounded-none border-[2px] border-black bg-[#FFFFFF] hover:bg-[#FF5252] text-black text-xs font-bold uppercase tracking-wider nb-press cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleSave}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-none nb-button text-xs uppercase tracking-wider cursor-pointer"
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
