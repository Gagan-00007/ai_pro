"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Check,
  KeyRound,
  LogIn,
  LogOut,
  Moon,
  Pencil,
  Pin,
  Plus,
  Search,
  Sun,
  Trash2,
  User,
  X,
} from "lucide-react";
import { useChatStore } from "@/store/chatStore";
import { PROVIDERS } from "@/lib/providers";
import { getSupabaseClient } from "@/lib/supabase";
import { GrokLogo } from "./GrokLogo";

export function Sidebar() {
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");

  const sidebarOpen = useChatStore((s) => s.sidebarOpen);
  const setSidebarOpen = useChatStore((s) => s.setSidebarOpen);
  const conversations = useChatStore((s) => s.conversations);
  const activeConversationId = useChatStore((s) => s.activeConversationId);
  const selectConversation = useChatStore((s) => s.selectConversation);
  const deleteConversation = useChatStore((s) => s.deleteConversation);
  const renameConversation = useChatStore((s) => s.renameConversation);
  const togglePinConversation = useChatStore((s) => s.togglePinConversation);
  const setSettingsOpen = useChatStore((s) => s.setSettingsOpen);
  const setAuthModalOpen = useChatStore((s) => s.setAuthModalOpen);
  const user = useChatStore((s) => s.user);
  const syncing = useChatStore((s) => s.syncing);
  const useHostedCredits = useChatStore((s) => s.useHostedCredits);
  const hostedModel = useChatStore((s) => s.hostedModel);
  const hostedAvailable = useChatStore((s) => s.hostedAvailable);

  const theme = useChatStore((s) => s.settings.theme);
  const setTheme = useChatStore((s) => s.setTheme);
  const activeProvider = useChatStore((s) => s.settings.activeProvider);
  const providerConfig = useChatStore(
    (s) => s.settings.providers[s.settings.activeProvider]
  );

  const hasKey =
    Boolean(providerConfig?.apiKey?.trim()) || activeProvider === "custom";
  const usingHosted = !hasKey && useHostedCredits;

  const filtered = conversations
    .filter((c) => c.title.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return b.updatedAt - a.updatedAt;
    });

  const startRename = (id: string, currentTitle: string) => {
    setEditingId(id);
    setEditTitle(currentTitle);
  };

  const commitRename = (id: string) => {
    renameConversation(id, editTitle);
    setEditingId(null);
  };

  return (
    <AnimatePresence initial={false}>
      {sidebarOpen && (
        <>
          {/* Mobile backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs md:hidden"
          />

          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 272, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="fixed md:relative z-40 h-full shrink-0 border-r-[3px] border-black bg-[#FFEB3B] text-black flex flex-col overflow-hidden"
          >
            <div className="w-[272px] h-full flex flex-col">
              {/* Top Brand + New Chat */}
              <div className="h-16 px-4 flex items-center justify-between border-b-[3px] border-black">
                <button
                  type="button"
                  onClick={() => selectConversation(null)}
                  className="flex items-center gap-2.5 text-sm font-bold uppercase tracking-widest cursor-pointer"
                >
                  <GrokLogo size={20} />
                  <span>GROK</span>
                </button>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => selectConversation(null)}
                    aria-label="New Chat"
                    title="New Chat (Ctrl+Shift+O)"
                    className="p-1.5 rounded-none border-[2px] border-black bg-[#FFFFFF] text-black hover:bg-[#4CAF50] nb-press cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(false)}
                    aria-label="Close sidebar"
                    title="Close sidebar"
                    className="p-1.5 rounded-none border-[2px] border-black bg-[#FF5252] text-black nb-press cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Search */}
              <div className="p-3 border-b-[3px] border-black">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-none border-[3px] border-black bg-[#FFFFFF] text-black shadow-[3px_3px_0_#000]">
                  <Search className="w-3.5 h-3.5 text-black" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search chats..."
                    aria-label="Search conversations"
                    className="w-full bg-transparent text-xs font-mono font-bold text-black placeholder:text-[#4B5563] focus:outline-none"
                  />
                </div>
              </div>

              {/* Conversation List */}
              <div className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-2">
                {filtered.length === 0 ? (
                  <p className="px-3 py-6 text-center text-xs font-bold text-black">
                    {conversations.length === 0
                      ? "No conversations yet"
                      : "No matching chats"}
                  </p>
                ) : (
                  filtered.map((conv) => {
                    const active = conv.id === activeConversationId;
                    return (
                      <div
                        key={conv.id}
                        className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-none border-[2px] border-black text-xs font-bold transition-all duration-100 cursor-pointer ${
                          active
                            ? "bg-black text-white shadow-[3px_3px_0_#2196F3]"
                            : "bg-[#FFFFFF] text-black hover:bg-[#FF9800] shadow-[2px_2px_0_#000]"
                        }`}
                        onClick={() => {
                          selectConversation(conv.id);
                          if (window.innerWidth < 768) setSidebarOpen(false);
                        }}
                      >
                        {editingId === conv.id ? (
                          <div
                            className="flex items-center gap-1 flex-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              autoFocus
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") commitRename(conv.id);
                                if (e.key === "Escape") setEditingId(null);
                              }}
                              className="w-full bg-[var(--bg-primary)] px-1.5 py-0.5 rounded border border-[var(--border-strong)] text-xs focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => commitRename(conv.id)}
                              className="p-1 hover:text-[var(--text-primary)]"
                            >
                              <Check className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-1.5 min-w-0 flex-1">
                              {conv.pinned && (
                                <Pin className="w-3 h-3 shrink-0 text-[var(--text-primary)]" />
                              )}
                              <span className="truncate">{conv.title}</span>
                            </div>
                            <div
                              className="hidden group-hover:flex items-center gap-0.5 shrink-0"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => togglePinConversation(conv.id)}
                                aria-label={conv.pinned ? "Unpin conversation" : "Pin conversation"}
                                title={conv.pinned ? "Unpin" : "Pin"}
                                className="p-1 rounded-none hover:bg-[var(--bg-hover)] cursor-pointer"
                              >
                                <Pin className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => startRename(conv.id, conv.title)}
                                aria-label="Rename conversation"
                                title="Rename"
                                className="p-1 rounded-none hover:bg-[var(--bg-hover)] cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteConversation(conv.id)}
                                aria-label="Delete conversation"
                                title="Delete"
                                className="p-1 rounded-none hover:bg-[var(--bg-hover)] cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Bottom Controls: Account + BYOK Settings + Theme */}
              <div className="p-3 border-t-[3px] border-black space-y-2.5 bg-[#FFFBEB]">
                {user ? (
                  <div className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-none border-[3px] border-black bg-[#4CAF50] text-black shadow-[3px_3px_0_#000] text-xs font-bold">
                    <div className="flex items-center gap-2 min-w-0">
                      <User className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {syncing ? "Syncing..." : user.email || "Signed in"}
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label="Sign out"
                      title="Sign out"
                      onClick={() => {
                        const sb = getSupabaseClient();
                        if (sb) void sb.auth.signOut();
                      }}
                      className="p-1 rounded-none border-[2px] border-black bg-[#FFFFFF] text-black hover:bg-[#FF5252] cursor-pointer"
                    >
                      <LogOut className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-none border-[3px] border-black bg-[#4CAF50] text-black shadow-[3px_3px_0_#000] nb-press text-xs font-bold uppercase tracking-wider cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Sign In / Sync Chats</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-none border-[3px] border-black bg-[#FFFFFF] text-black shadow-[3px_3px_0_#000] nb-press text-xs font-bold cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <KeyRound className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {usingHosted
                        ? `Granite · ${hostedModel}`
                        : `${PROVIDERS[activeProvider].shortName} · ${providerConfig?.selectedModel}`}
                    </span>
                  </div>
                  <span
                    className={`w-2.5 h-2.5 rounded-none border border-black shrink-0 ${
                      hasKey || (usingHosted && user && hostedAvailable)
                        ? "bg-[#4CAF50]"
                        : "bg-[#FF5252]"
                    }`}
                    title={
                      hasKey
                        ? "API key configured"
                        : usingHosted && user
                        ? "Using Free Granite Credits"
                        : "No API key set"
                    }
                  />
                </button>

                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-mono font-bold text-black">
                    Ctrl+K
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setTheme(theme === "dark" ? "light" : "dark")
                    }
                    aria-label="Toggle color theme"
                    title="Toggle Light / Dark"
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-none border-[2px] border-black bg-[#2196F3] text-black font-bold text-xs nb-press cursor-pointer"
                  >
                    {theme === "dark" ? (
                      <>
                        <Sun className="w-3.5 h-3.5" />
                        <span>Light</span>
                      </>
                    ) : (
                      <>
                        <Moon className="w-3.5 h-3.5" />
                        <span>Dark</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
