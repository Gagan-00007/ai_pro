"use client";

import { create } from "zustand";
import {
  AppSettings,
  Attachment,
  ChatMode,
  Conversation,
  Message,
  PersonaId,
  ProviderId,
  ThemeMode,
} from "@/types/chat";
import { PROVIDERS } from "@/lib/providers";
import { getSupabaseClient } from "@/lib/supabase";
import {
  clearAllRemoteConversations,
  deleteConversationRemote,
  deleteMessagesRemote,
  fetchUserConversations,
  upsertConversationRemote,
  upsertMessageRemote,
} from "@/lib/supabaseSync";

const CHATS_STORAGE_KEY = "grok_clone_chats_v1";
const SETTINGS_STORAGE_KEY = "grok_clone_settings_v1";
const SESSION_KEYS_STORAGE_KEY = "grok_clone_session_keys_v1";

function createDefaultProviders(): AppSettings["providers"] {
  return {
    xai: {
      apiKey: "",
      baseUrl: PROVIDERS.xai.defaultBaseUrl,
      selectedModel: PROVIDERS.xai.defaultModel,
    },
    openai: {
      apiKey: "",
      baseUrl: PROVIDERS.openai.defaultBaseUrl,
      selectedModel: PROVIDERS.openai.defaultModel,
    },
    anthropic: {
      apiKey: "",
      baseUrl: PROVIDERS.anthropic.defaultBaseUrl,
      selectedModel: PROVIDERS.anthropic.defaultModel,
    },
    gemini: {
      apiKey: "",
      baseUrl: PROVIDERS.gemini.defaultBaseUrl,
      selectedModel: PROVIDERS.gemini.defaultModel,
    },
    ibm: {
      apiKey: "",
      baseUrl: PROVIDERS.ibm.defaultBaseUrl,
      projectId: "",
      selectedModel: PROVIDERS.ibm.defaultModel,
    },
    openrouter: {
      apiKey: "",
      baseUrl: PROVIDERS.openrouter.defaultBaseUrl,
      selectedModel: PROVIDERS.openrouter.defaultModel,
    },
    custom: {
      apiKey: "",
      baseUrl: PROVIDERS.custom.defaultBaseUrl,
      selectedModel: PROVIDERS.custom.defaultModel,
    },
  };
}

const DEFAULT_SETTINGS: AppSettings = {
  theme: "light",
  activeProvider: "xai",
  providers: createDefaultProviders(),
  mode: "normal",
  persona: "grok",
  customSystemPrompt: "",
  sessionOnlyKeys: false,
  voice: {
    autoSpeak: false,
    sttProvider: "browser",
    ttsProvider: "browser",
    speechRate: 1.05,
  },
};

export interface AuthUser {
  id: string;
  email?: string;
}

export interface ChatState {
  hydrated: boolean;
  user: AuthUser | null;
  syncing: boolean;
  authModalOpen: boolean;
  tokenBalance: number | null;
  tokensUsed: number;
  hostedAvailable: boolean;
  hostedModel: string;
  useHostedCredits: boolean;
  conversations: Conversation[];
  activeConversationId: string | null;
  settings: AppSettings;
  sidebarOpen: boolean;
  settingsOpen: boolean;
  voiceOverlayOpen: boolean;
  commandPaletteOpen: boolean;
  memorySheetOpen: boolean;
  artifactContent: { title: string; language: string; code: string } | null;

  hydrate: () => void;
  setUser: (user: AuthUser | null) => Promise<void>;
  refreshCredits: () => Promise<void>;
  setUseHostedCredits: (useHosted: boolean) => void;
  setAuthModalOpen: (open: boolean) => void;
  setSidebarOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  setVoiceOverlayOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setMemorySheetOpen: (open: boolean) => void;
  setArtifactContent: (
    artifact: { title: string; language: string; code: string } | null
  ) => void;

  setTheme: (theme: ThemeMode) => void;
  setActiveProvider: (provider: ProviderId) => void;
  updateProviderConfig: (
    provider: ProviderId,
    patch: Partial<AppSettings["providers"][ProviderId]>
  ) => void;
  setMode: (mode: ChatMode) => void;
  setPersona: (persona: PersonaId) => void;
  setCustomSystemPrompt: (prompt: string) => void;
  setSessionOnlyKeys: (sessionOnly: boolean) => void;
  updateVoiceSettings: (patch: Partial<AppSettings["voice"]>) => void;

  createConversation: () => string;
  selectConversation: (id: string | null) => void;
  deleteConversation: (id: string) => void;
  renameConversation: (id: string, title: string) => void;
  togglePinConversation: (id: string) => void;
  updateConversationMemory: (id: string, memorySheet: string) => void;
  clearAllConversations: () => void;

  addMessage: (conversationId: string, message: Message) => void;
  updateMessage: (
    conversationId: string,
    messageId: string,
    patch: Partial<Message>
  ) => void;
  truncateFromMessage: (conversationId: string, messageId: string) => void;
  importData: (conversations: Conversation[]) => void;
}

function persistChats(conversations: Conversation[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CHATS_STORAGE_KEY, JSON.stringify(conversations));
  } catch {
    // Ignore quota errors
  }
}

function persistSettings(settings: AppSettings) {
  if (typeof window === "undefined") return;
  try {
    if (settings.sessionOnlyKeys) {
      const keysOnly: Record<string, string> = {};
      const strippedProviders = { ...settings.providers };
      (Object.keys(strippedProviders) as ProviderId[]).forEach((pid) => {
        keysOnly[pid] = strippedProviders[pid].apiKey;
        strippedProviders[pid] = { ...strippedProviders[pid], apiKey: "" };
      });
      sessionStorage.setItem(SESSION_KEYS_STORAGE_KEY, JSON.stringify(keysOnly));
      localStorage.setItem(
        SETTINGS_STORAGE_KEY,
        JSON.stringify({ ...settings, providers: strippedProviders })
      );
    } else {
      sessionStorage.removeItem(SESSION_KEYS_STORAGE_KEY);
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    }
  } catch {
    // Ignore storage errors
  }
}

export const useChatStore = create<ChatState>((set, get) => ({
  hydrated: false,
  user: null,
  syncing: false,
  authModalOpen: false,
  tokenBalance: null,
  tokensUsed: 0,
  hostedAvailable: false,
  hostedModel: "ibm/granite-4-h-small",
  useHostedCredits: true,
  conversations: [],
  activeConversationId: null,
  settings: DEFAULT_SETTINGS,
  sidebarOpen: true,
  settingsOpen: false,
  voiceOverlayOpen: false,
  commandPaletteOpen: false,
  memorySheetOpen: false,
  artifactContent: null,

  hydrate: () => {
    if (typeof window === "undefined" || get().hydrated) return;
    let conversations: Conversation[] = [];
    let settings: AppSettings = DEFAULT_SETTINGS;

    try {
      const rawChats = localStorage.getItem(CHATS_STORAGE_KEY);
      if (rawChats) {
        conversations = JSON.parse(rawChats);
      }
      const rawSettings = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (rawSettings) {
        const parsed = JSON.parse(rawSettings);
        settings = {
          ...DEFAULT_SETTINGS,
          ...parsed,
          providers: {
            ...createDefaultProviders(),
            ...(parsed.providers || {}),
          },
          voice: {
            ...DEFAULT_SETTINGS.voice,
            ...(parsed.voice || {}),
          },
        };
        const deprecatedGemini = [
          "gemini-2.5-pro",
          "gemini-2.5-flash",
          "gemini-2.0-flash",
        ];
        if (deprecatedGemini.includes(settings.providers.gemini.selectedModel)) {
          settings.providers.gemini = {
            ...settings.providers.gemini,
            selectedModel: PROVIDERS.gemini.defaultModel,
          };
        }
        if (settings.providers.ibm.selectedModel === "ibm/granite-3-8b-instruct") {
          settings.providers.ibm = {
            ...settings.providers.ibm,
            selectedModel: PROVIDERS.ibm.defaultModel,
          };
        }
        if (settings.providers.openrouter.selectedModel === "x-ai/grok-3-mini-beta") {
          settings.providers.openrouter = {
            ...settings.providers.openrouter,
            selectedModel: PROVIDERS.openrouter.defaultModel,
          };
        }
      }
      if (settings.sessionOnlyKeys) {
        const rawSessionKeys = sessionStorage.getItem(SESSION_KEYS_STORAGE_KEY);
        if (rawSessionKeys) {
          const keys = JSON.parse(rawSessionKeys);
          (Object.keys(settings.providers) as ProviderId[]).forEach((pid) => {
            if (keys[pid]) {
              settings.providers[pid] = {
                ...settings.providers[pid],
                apiKey: keys[pid],
              };
            }
          });
        }
      }
    } catch {
      // Fallback to defaults
    }

    const isMobile = window.innerWidth < 768;
    set({
      hydrated: true,
      conversations,
      settings,
      sidebarOpen: !isMobile,
    });
    void get().refreshCredits();
  },

  refreshCredits: async () => {
    try {
      const sb = getSupabaseClient();
      const session = sb ? (await sb.auth.getSession()).data.session : null;
      const headers: Record<string, string> = {};
      if (session?.access_token) {
        headers["Authorization"] = `Bearer ${session.access_token}`;
      }
      const res = await fetch("/api/credits", { headers });
      if (!res.ok) return;
      const data = await res.json();
      set({
        tokenBalance: data.tokenBalance ?? null,
        tokensUsed: data.tokensUsed ?? 0,
        hostedAvailable: Boolean(data.hostedAvailable),
        hostedModel: data.hostedModel || "ibm/granite-4-h-small",
      });
    } catch {
      // Ignore network errors
    }
  },

  setUseHostedCredits: (useHostedCredits) => set({ useHostedCredits }),

  setUser: async (user) => {
    set({ user });
    if (!user) {
      let localChats: Conversation[] = [];
      try {
        const raw = localStorage.getItem(CHATS_STORAGE_KEY);
        if (raw) localChats = JSON.parse(raw);
      } catch {
        // Ignore
      }
      set({ conversations: localChats, activeConversationId: null, tokenBalance: null });
      void get().refreshCredits();
      return;
    }

    set({ syncing: true });
    try {
      const [remote] = await Promise.all([
        fetchUserConversations(user.id),
        get().refreshCredits(),
      ]);
      set({ conversations: remote });
    } finally {
      set({ syncing: false });
    }
  },
  setAuthModalOpen: (open) => set({ authModalOpen: open }),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setSettingsOpen: (open) => set({ settingsOpen: open }),
  setVoiceOverlayOpen: (open) => set({ voiceOverlayOpen: open }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setMemorySheetOpen: (open) => set({ memorySheetOpen: open }),
  setArtifactContent: (artifact) => set({ artifactContent: artifact }),

  setTheme: (theme) => {
    const next = { ...get().settings, theme };
    persistSettings(next);
    set({ settings: next });
  },

  setActiveProvider: (activeProvider) => {
    const next = { ...get().settings, activeProvider };
    persistSettings(next);
    set({ settings: next });
  },

  updateProviderConfig: (provider, patch) => {
    const prev = get().settings;
    const next: AppSettings = {
      ...prev,
      providers: {
        ...prev.providers,
        [provider]: {
          ...prev.providers[provider],
          ...patch,
        },
      },
    };
    persistSettings(next);
    set({ settings: next });
  },

  setMode: (mode) => {
    const next = { ...get().settings, mode };
    persistSettings(next);
    set({ settings: next });
  },

  setPersona: (persona) => {
    const next = { ...get().settings, persona };
    persistSettings(next);
    set({ settings: next });
  },

  setCustomSystemPrompt: (customSystemPrompt) => {
    const next = { ...get().settings, customSystemPrompt };
    persistSettings(next);
    set({ settings: next });
  },

  setSessionOnlyKeys: (sessionOnlyKeys) => {
    const next = { ...get().settings, sessionOnlyKeys };
    persistSettings(next);
    set({ settings: next });
  },

  updateVoiceSettings: (patch) => {
    const prev = get().settings;
    const next: AppSettings = {
      ...prev,
      voice: { ...prev.voice, ...patch },
    };
    persistSettings(next);
    set({ settings: next });
  },

  createConversation: () => {
    const id = crypto.randomUUID();
    const now = Date.now();
    const conv: Conversation = {
      id,
      title: "New Chat",
      createdAt: now,
      updatedAt: now,
      messages: [],
    };
    const conversations = [conv, ...get().conversations];
    persistChats(conversations);
    set({ conversations, activeConversationId: id });
    const user = get().user;
    if (user) {
      void upsertConversationRemote(user.id, conv);
    }
    return id;
  },

  selectConversation: (id) => set({ activeConversationId: id, artifactContent: null }),

  deleteConversation: (id) => {
    const conversations = get().conversations.filter((c) => c.id !== id);
    persistChats(conversations);
    const activeConversationId =
      get().activeConversationId === id ? null : get().activeConversationId;
    set({ conversations, activeConversationId });
    const user = get().user;
    if (user) {
      void deleteConversationRemote(user.id, id);
    }
  },

  renameConversation: (id, title) => {
    const conversations = get().conversations.map((c) =>
      c.id === id ? { ...c, title: title.trim() || "Untitled", updatedAt: Date.now() } : c
    );
    persistChats(conversations);
    set({ conversations });
    const user = get().user;
    const updated = conversations.find((c) => c.id === id);
    if (user && updated) {
      void upsertConversationRemote(user.id, updated);
    }
  },

  togglePinConversation: (id) => {
    const conversations = get().conversations.map((c) =>
      c.id === id ? { ...c, pinned: !c.pinned } : c
    );
    persistChats(conversations);
    set({ conversations });
    const user = get().user;
    const updated = conversations.find((c) => c.id === id);
    if (user && updated) {
      void upsertConversationRemote(user.id, updated);
    }
  },

  updateConversationMemory: (id, memorySheet) => {
    const conversations = get().conversations.map((c) =>
      c.id === id ? { ...c, memorySheet, updatedAt: Date.now() } : c
    );
    persistChats(conversations);
    set({ conversations });
    const user = get().user;
    const updated = conversations.find((c) => c.id === id);
    if (user && updated) {
      void upsertConversationRemote(user.id, updated);
    }
  },

  clearAllConversations: () => {
    persistChats([]);
    set({ conversations: [], activeConversationId: null });
    const user = get().user;
    if (user) {
      void clearAllRemoteConversations(user.id);
    }
  },

  addMessage: (conversationId, message) => {
    const conversations = get().conversations.map((c) => {
      if (c.id !== conversationId) return c;
      const isFirstUser =
        c.messages.length === 0 && message.role === "user" && c.title === "New Chat";
      const autoTitle = isFirstUser
        ? message.content.slice(0, 42).replace(/\s+/g, " ").trim() || "New Chat"
        : c.title;
      return {
        ...c,
        title: autoTitle,
        updatedAt: Date.now(),
        messages: [...c.messages, message],
      };
    });
    persistChats(conversations);
    set({ conversations });
    const user = get().user;
    const updatedConv = conversations.find((c) => c.id === conversationId);
    if (user && updatedConv) {
      void upsertConversationRemote(user.id, updatedConv);
      if (!message.isStreaming) {
        void upsertMessageRemote(user.id, conversationId, message);
      }
    }
  },

  updateMessage: (conversationId, messageId, patch) => {
    const conversations = get().conversations.map((c) => {
      if (c.id !== conversationId) return c;
      return {
        ...c,
        updatedAt: Date.now(),
        messages: c.messages.map((m) =>
          m.id === messageId ? { ...m, ...patch } : m
        ),
      };
    });
    persistChats(conversations);
    set({ conversations });
    const user = get().user;
    if (user && patch.isStreaming === false) {
      const updatedConv = conversations.find((c) => c.id === conversationId);
      const updatedMsg = updatedConv?.messages.find((m) => m.id === messageId);
      if (updatedConv && updatedMsg) {
        void upsertConversationRemote(user.id, updatedConv);
        void upsertMessageRemote(user.id, conversationId, updatedMsg);
      }
    }
  },

  truncateFromMessage: (conversationId, messageId) => {
    const targetConv = get().conversations.find((c) => c.id === conversationId);
    const removedIds: string[] = [];
    const conversations = get().conversations.map((c) => {
      if (c.id !== conversationId) return c;
      const idx = c.messages.findIndex((m) => m.id === messageId);
      if (idx === -1) return c;
      removedIds.push(...c.messages.slice(idx).map((m) => m.id));
      return {
        ...c,
        updatedAt: Date.now(),
        messages: c.messages.slice(0, idx),
      };
    });
    persistChats(conversations);
    set({ conversations });
    const user = get().user;
    if (user && targetConv && removedIds.length > 0) {
      void deleteMessagesRemote(user.id, removedIds);
    }
  },

  importData: (imported) => {
    const existingIds = new Set(get().conversations.map((c) => c.id));
    const merged = [
      ...imported.filter((c) => !existingIds.has(c.id)),
      ...get().conversations,
    ];
    persistChats(merged);
    set({ conversations: merged });
  },
}));

export function formatAttachmentContext(attachments?: Attachment[]): string {
  if (!attachments || attachments.length === 0) return "";
  const textParts = attachments
    .filter((a) => a.textContent)
    .map((a) => `\n\n--- File: ${a.name} ---\n${a.textContent}`);
  return textParts.join("");
}
