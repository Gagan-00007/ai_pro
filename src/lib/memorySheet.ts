import { AppSettings, Message } from "@/types/chat";
import { PROVIDERS } from "./providers";

export const RECENT_MESSAGE_WINDOW = 8;

export function buildContextWindow(
  messages: Message[],
  memorySheet?: string
): {
  memoryPrompt: string;
  recentMessages: Message[];
} {
  const sheet = memorySheet?.trim() || "";
  if (!sheet) {
    return {
      memoryPrompt: "",
      recentMessages: messages,
    };
  }

  return {
    memoryPrompt: `\n\n[Conversation Data Sheet — Persistent Facts & Context]:\n${sheet}\n\nUse this Data Sheet as authoritative memory for earlier parts of this conversation.`,
    recentMessages: messages.slice(-RECENT_MESSAGE_WINDOW),
  };
}

export async function generateMemorySheet(params: {
  existingSheet: string;
  messages: Message[];
  settings: AppSettings;
}): Promise<string> {
  const { existingSheet, messages, settings } = params;
  const activePid = settings.activeProvider;
  const cfg = settings.providers[activePid];
  const meta = PROVIDERS[activePid];

  if (!cfg.apiKey?.trim() && activePid !== "custom") {
    throw new Error(`Add your ${meta.name} API key in Settings first.`);
  }

  const transcript = messages
    .slice(-12)
    .filter((m) => !m.error && m.content.trim())
    .map((m) => `${m.role.toUpperCase()}: ${m.content.slice(0, 1200)}`)
    .join("\n\n");

  const prompt = `Update the concise Conversation Data Sheet below using the recent messages.
Keep only durable, important facts:
- User goals, preferences, names, and constraints
- Technical stack, file paths, decisions, and key outputs
- Open questions or next steps

Rules:
- Use clean bullet points under short headings.
- Merge with Existing Data Sheet without duplicating.
- Be ultra-concise (under 250 words). Do not include small talk.

Existing Data Sheet:
${existingSheet.trim() || "(empty)"}

Recent Messages:
${transcript}`;

  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      provider: activePid,
      apiKey: cfg.apiKey.trim(),
      baseUrl: cfg.baseUrl?.trim() || meta.defaultBaseUrl,
      projectId: cfg.projectId?.trim(),
      model: cfg.selectedModel,
      systemPrompt:
        "You maintain a compact, factual Conversation Data Sheet. Output only the updated bullet-point Data Sheet.",
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!res.ok || !res.body) {
    const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    throw new Error(err.error || "Failed to update Data Sheet");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let result = "";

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
        if (parsed.text) result += parsed.text;
      } catch {
        // Ignore partial JSON
      }
    }
  }

  return result.trim();
}
