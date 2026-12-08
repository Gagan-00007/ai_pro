import { ChatMode, PersonaId, ProviderId } from "@/types/chat";

export interface ProviderMeta {
  id: ProviderId;
  name: string;
  shortName: string;
  defaultBaseUrl: string;
  keyPlaceholder: string;
  defaultModel: string;
  models: { id: string; label: string; context?: string }[];
  description: string;
}

export const PROVIDERS: Record<ProviderId, ProviderMeta> = {
  xai: {
    id: "xai",
    name: "xAI (Grok)",
    shortName: "xAI",
    defaultBaseUrl: "https://api.x.ai/v1",
    keyPlaceholder: "xai-...",
    defaultModel: "grok-3-mini",
    models: [
      { id: "grok-3", label: "Grok 3", context: "131k" },
      { id: "grok-3-mini", label: "Grok 3 Mini", context: "131k" },
      { id: "grok-2-latest", label: "Grok 2", context: "131k" },
      { id: "grok-2-vision-1212", label: "Grok 2 Vision", context: "32k" },
    ],
    description: "Native Grok models via xAI API",
  },
  openai: {
    id: "openai",
    name: "OpenAI",
    shortName: "OpenAI",
    defaultBaseUrl: "https://api.openai.com/v1",
    keyPlaceholder: "sk-...",
    defaultModel: "gpt-4o-mini",
    models: [
      { id: "gpt-4o", label: "GPT-4o", context: "128k" },
      { id: "gpt-4o-mini", label: "GPT-4o Mini", context: "128k" },
      { id: "o3-mini", label: "o3-mini", context: "200k" },
      { id: "gpt-4.1", label: "GPT-4.1", context: "1M" },
    ],
    description: "OpenAI GPT & reasoning models (also powers optional Whisper/TTS)",
  },
  anthropic: {
    id: "anthropic",
    name: "Anthropic (Claude)",
    shortName: "Claude",
    defaultBaseUrl: "https://api.anthropic.com/v1",
    keyPlaceholder: "sk-ant-...",
    defaultModel: "claude-3-7-sonnet-latest",
    models: [
      { id: "claude-3-7-sonnet-latest", label: "Claude 3.7 Sonnet", context: "200k" },
      { id: "claude-3-5-haiku-latest", label: "Claude 3.5 Haiku", context: "200k" },
      { id: "claude-sonnet-4-20250514", label: "Claude Sonnet 4", context: "200k" },
    ],
    description: "Anthropic Claude models via stateless server proxy",
  },
  gemini: {
    id: "gemini",
    name: "Google Gemini",
    shortName: "Gemini",
    defaultBaseUrl: "https://generativelanguage.googleapis.com/v1beta",
    keyPlaceholder: "AIza...",
    defaultModel: "gemini-3.8-flash",
    models: [
      { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash (Free Tier)", context: "1M" },
      { id: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen", context: "1M" },
      { id: "gemini-4-argon", label: "Gemini 4 Argon", context: "1M" },
      { id: "gemini-4-neon", label: "Gemini 4 Neon", context: "1M" },
      { id: "gemini-4-carbon", label: "Gemini 4 Carbon (Paid)", context: "1M" },
    ],
    description: "Google Gemini models via AI Studio key (auto-falls back to Free Tier Flash if needed)",
  },
  ibm: {
    id: "ibm",
    name: "IBM Granite",
    shortName: "Granite",
    defaultBaseUrl: "https://us-south.ml.cloud.ibm.com/ml/v1",
    keyPlaceholder: "IBM Cloud API key or Bearer token...",
    defaultModel: "ibm/granite-4-h-small",
    models: [
      { id: "ibm/granite-4-h-small", label: "Granite 4 Small", context: "128k" },
      { id: "ibm/granite-4-h-micro", label: "Granite 4 Micro", context: "128k" },
      { id: "ibm/granite-3-3-8b-instruct", label: "Granite 3.3 8B Instruct", context: "128k" },
      { id: "ibm/granite-3-2-8b-instruct", label: "Granite 3.2 8B Instruct", context: "128k" },
      { id: "ibm/granite-vision-3-2-2b", label: "Granite Vision 3.2 2B", context: "128k" },
      { id: "ibm/granite-guardian-3-8b", label: "Granite Guardian 3 8B", context: "8k" },
    ],
    description: "IBM Granite models via watsonx.ai (API Key + Project ID) or compatible endpoint",
  },
  openrouter: {
    id: "openrouter",
    name: "OpenRouter",
    shortName: "OpenRouter",
    defaultBaseUrl: "https://openrouter.ai/api/v1",
    keyPlaceholder: "sk-or-v1-...",
    defaultModel: "x-ai/grok-4.3",
    models: [
      { id: "x-ai/grok-4.3", label: "xAI: Grok 4.3", context: "131k" },
      { id: "deepseek/deepseek-r1:free", label: "DeepSeek R1 (Free)", context: "64k" },
      { id: "meta-llama/llama-3.3-70b-instruct:free", label: "Llama 3.3 70B (Free)", context: "128k" },
      { id: "anthropic/claude-3.7-sonnet", label: "Anthropic: Claude 3.7 Sonnet", context: "200k" },
      { id: "openai/gpt-4o-mini", label: "OpenAI: GPT-4o Mini", context: "128k" },
    ],
    description: "Unified access to 100+ models with one key",
  },
  custom: {
    id: "custom",
    name: "Custom (OpenAI-Compatible)",
    shortName: "Custom",
    defaultBaseUrl: "http://localhost:11434/v1",
    keyPlaceholder: "optional-or-local-key",
    defaultModel: "llama3.2",
    models: [
      { id: "llama3.2", label: "Llama 3.2 (Local)" },
      { id: "qwen2.5-coder", label: "Qwen 2.5 Coder" },
      { id: "mistral", label: "Mistral" },
    ],
    description: "Ollama, LM Studio, vLLM, or any OpenAI-compatible endpoint",
  },
};

export const PERSONAS: Record<
  PersonaId,
  { id: PersonaId; label: string; description: string; prompt: string }
> = {
  grok: {
    id: "grok",
    label: "Nexa",
    description: "Sharp, witty, direct, and unfiltered clarity",
    prompt:
      "You are Nexa: maximally helpful, sharp, direct, with a subtle dry wit. Avoid fluff, corporate disclaimers, and unnecessary hedging. Give clear, accurate, well-structured answers.",
  },
  concise: {
    id: "concise",
    label: "Concise",
    description: "Minimalist, bullet-first, zero filler",
    prompt:
      "You are an ultra-concise assistant. Respond with maximum signal and minimum words. Use bullet points and code blocks where helpful. Skip intros and outros.",
  },
  engineer: {
    id: "engineer",
    label: "Engineer",
    description: "Deep technical rigor, clean code, edge cases",
    prompt:
      "You are a principal software engineer. Prioritize correctness, clean architecture, performance, and edge cases. Provide production-ready code with concise explanations.",
  },
  custom: {
    id: "custom",
    label: "Custom",
    description: "Your own custom system instructions",
    prompt: "",
  },
};

export function buildSystemPrompt(
  persona: PersonaId,
  customPrompt: string,
  mode: ChatMode
): string {
  const base =
    persona === "custom"
      ? customPrompt.trim() || PERSONAS.grok.prompt
      : PERSONAS[persona].prompt;

  if (mode === "think") {
    return `${base}\n\n[Thinking Mode]: Before giving your final answer, carefully reason through the problem step by step inside <think>...</think> tags, then provide a crisp final response outside the tags.`;
  }
  if (mode === "deep") {
    return `${base}\n\n[Deep Mode]: Provide an exhaustive, multi-angle analysis. First outline your reasoning inside <think>...</think> tags, then deliver a comprehensive, structured breakdown with examples, trade-offs, and actionable takeaways.`;
  }
  return base;
}

export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}
