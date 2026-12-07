export type ProviderId =
  | "xai"
  | "openai"
  | "anthropic"
  | "gemini"
  | "ibm"
  | "openrouter"
  | "custom";

export type ChatMode = "normal" | "think" | "deep";

export type PersonaId = "grok" | "concise" | "engineer" | "custom";

export type ThemeMode = "dark" | "light";

export interface Attachment {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl?: string;
  textContent?: string;
}

export interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  reasoning?: string;
  attachments?: Attachment[];
  createdAt: number;
  model?: string;
  provider?: ProviderId;
  tokenEstimate?: number;
  isStreaming?: boolean;
  error?: string;
}

export interface Conversation {
  id: string;
  title: string;
  pinned?: boolean;
  memorySheet?: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
}

export interface ProviderConfig {
  apiKey: string;
  baseUrl?: string;
  projectId?: string;
  selectedModel: string;
}

export interface VoiceSettings {
  autoSpeak: boolean;
  sttProvider: "browser" | "openai";
  ttsProvider: "browser" | "openai";
  speechRate: number;
  voiceName?: string;
}

export interface AppSettings {
  theme: ThemeMode;
  activeProvider: ProviderId;
  providers: Record<ProviderId, ProviderConfig>;
  mode: ChatMode;
  persona: PersonaId;
  customSystemPrompt: string;
  sessionOnlyKeys: boolean;
  voice: VoiceSettings;
}
