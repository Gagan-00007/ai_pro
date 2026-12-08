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
            className="fixed md:relative z-40 h-full shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-primary)] flex flex-col overflow-hidden"
          >
            <div className="w-[272px] h-full flex flex-col">
              {/* Top Brand + New Chat */}
              <div className="h-16 px-4 flex items-center justify-between border-b border-[var(--border-subtle)] film-leak">
                <button
                  type="button"
                  onClick={() => selectConversation(null)}
                  className="flex items-center gap-2.5 text-sm font-normal uppercase tracking-widest cursor-pointer"
                >
                  <GrokLogo size={20} />
                  <span>NEXA</span>
                </button>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => selectConversation(null)}
                    aria-label="New Chat"
                    title="New Chat (Ctrl+Shift+O)"
                    className="p-1.5 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors duration-200 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(false)}
                    aria-label="Close sidebar"
                    title="Close sidebar"
                    className="p-1.5 rounded-sm border border-[var(--border-subtle)] bg-[#E8B4B8] text-[#4E342E] hover:border-[var(--border-strong)] transition-colors duration-200 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Search */}
              <div className="p-3 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]">
                  <Search className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search chats..."
                    aria-label="Search conversations"
                    className="w-full bg-transparent text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
                  />
                </div>
              </div>

              {/* Conversation List */}
              <div className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-1.5">
                {filtered.length === 0 ? (
                  <p className="px-3 py-6 text-center text-xs text-[var(--text-secondary)] italic">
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
                        className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-sm border text-xs transition-colors duration-200 cursor-pointer ${
                          active
                            ? "border-[#4A7B7C] bg-[#4A7B7C] text-white"
                            : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]"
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
              <div className="p-3 border-t border-[var(--border-subtle)] space-y-2.5 bg-[var(--bg-primary)]">
                {user ? (
                  <div className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-sm border border-[var(--border-subtle)] bg-[#D4A574] text-[#4E342E] text-xs">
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
                      className="p-1 rounded-sm border border-[#4E342E]/30 bg-[#FBF4E4] text-[#4E342E] hover:bg-[#E8B4B8] cursor-pointer"
                    >
                      <LogOut className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-sm film-button text-xs uppercase tracking-wider cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Sign In / Sync Chats</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors duration-200 text-xs cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <KeyRound className="w-3.5 h-3.5 shrink-0 text-[var(--border-strong)]" />
                    <span className="truncate">
                      {usingHosted
                        ? `Granite · ${hostedModel}`
                        : `${PROVIDERS[activeProvider].shortName} · ${providerConfig?.selectedModel}`}
                    </span>
                  </div>
                  <span
                    className={`w-2.5 h-2.5 rounded-full border border-[var(--border-subtle)] shrink-0 ${
                      hasKey || (usingHosted && user && hostedAvailable)
                        ? "bg-[#4A7B7C]"
                        : "bg-[#E8B4B8]"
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
                  <span className="text-[11px] font-mono text-[var(--text-secondary)]">
                    Ctrl+K
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setTheme(theme === "dark" ? "light" : "dark")
                    }
                    aria-label="Toggle color theme"
                    title="Toggle Light / Dark"
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--border-strong)] text-xs transition-colors duration-200 cursor-pointer"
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
