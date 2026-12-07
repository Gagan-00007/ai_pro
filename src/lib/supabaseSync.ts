import { getSupabaseClient } from "./supabase";
import { Attachment, Conversation, Message, ProviderId } from "@/types/chat";

interface DbConversation {
  id: string;
  user_id: string;
  title: string;
  pinned: boolean;
  memory_sheet: string | null;
  created_at: string;
  updated_at: string;
}

interface DbMessage {
  id: string;
  conversation_id: string;
  user_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  reasoning: string | null;
  attachments: Attachment[] | null;
  model: string | null;
  provider: ProviderId | null;
  token_estimate: number | null;
  error: string | null;
  created_at: string;
}

export async function fetchUserConversations(
  userId: string
): Promise<Conversation[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const { data: convRows, error: convErr } = await supabase
    .from("conversations")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (convErr || !convRows) {
    console.error("Failed to fetch conversations:", convErr?.message);
    return [];
  }

  const { data: msgRows, error: msgErr } = await supabase
    .from("messages")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (msgErr) {
    console.error("Failed to fetch messages:", msgErr.message);
  }

  const msgByConv = new Map<string, Message[]>();
  for (const row of (msgRows || []) as DbMessage[]) {
    const list = msgByConv.get(row.conversation_id) || [];
    list.push({
      id: row.id,
      role: row.role,
      content: row.content,
      reasoning: row.reasoning || undefined,
      attachments: row.attachments || undefined,
      model: row.model || undefined,
      provider: row.provider || undefined,
      tokenEstimate: row.token_estimate || undefined,
      error: row.error || undefined,
      createdAt: new Date(row.created_at).getTime(),
    });
    msgByConv.set(row.conversation_id, list);
  }

  return (convRows as DbConversation[]).map((c) => ({
    id: c.id,
    title: c.title,
    pinned: c.pinned,
    memorySheet: c.memory_sheet || "",
    createdAt: new Date(c.created_at).getTime(),
    updatedAt: new Date(c.updated_at).getTime(),
    messages: msgByConv.get(c.id) || [],
  }));
}

export async function upsertConversationRemote(
  userId: string,
  conv: Conversation
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  const { error } = await supabase.from("conversations").upsert({
    id: conv.id,
    user_id: userId,
    title: conv.title,
    pinned: Boolean(conv.pinned),
    memory_sheet: conv.memorySheet || "",
    created_at: new Date(conv.createdAt).toISOString(),
    updated_at: new Date(conv.updatedAt).toISOString(),
  });

  if (error) {
    console.error("Failed to upsert conversation:", error.message);
  }
}

export async function deleteConversationRemote(
  userId: string,
  convId: string
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  const { error } = await supabase
    .from("conversations")
    .delete()
    .eq("id", convId)
    .eq("user_id", userId);

  if (error) {
    console.error("Failed to delete conversation:", error.message);
  }
}

export async function upsertMessageRemote(
  userId: string,
  convId: string,
  msg: Message
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  const { error } = await supabase.from("messages").upsert({
    id: msg.id,
    conversation_id: convId,
    user_id: userId,
    role: msg.role,
    content: msg.content,
    reasoning: msg.reasoning || null,
    attachments: msg.attachments || null,
    model: msg.model || null,
    provider: msg.provider || null,
    token_estimate: msg.tokenEstimate || null,
    error: msg.error || null,
    created_at: new Date(msg.createdAt).toISOString(),
  });

  if (error) {
    console.error("Failed to upsert message:", error.message);
  }
}

export async function deleteMessagesRemote(
  userId: string,
  messageIds: string[]
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || messageIds.length === 0) return;

  const { error } = await supabase
    .from("messages")
    .delete()
    .in("id", messageIds)
    .eq("user_id", userId);

  if (error) {
    console.error("Failed to delete messages:", error.message);
  }
}

export async function clearAllRemoteConversations(
  userId: string
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  const { error } = await supabase
    .from("conversations")
    .delete()
    .eq("user_id", userId);

  if (error) {
    console.error("Failed to clear conversations:", error.message);
  }
}
