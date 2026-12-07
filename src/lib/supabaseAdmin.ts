import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { ProviderId } from "@/types/chat";

let adminClient: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;

  if (!adminClient) {
    adminClient = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return adminClient;
}

export function getHostedConfig() {
  const provider = (process.env.HOSTED_PROVIDER || "ibm")
    .trim()
    .toLowerCase() as ProviderId;
  const model = (process.env.HOSTED_MODEL || "ibm/granite-4-h-small").trim();
  const baseUrl = (
    process.env.HOSTED_BASE_URL || "https://us-south.ml.cloud.ibm.com/ml/v1"
  ).trim();
  const apiKey = (process.env.HOSTED_API_KEY || "").trim();
  const projectId = (process.env.HOSTED_PROJECT_ID || "").trim();
  const defaultTokens = parseInt(
    process.env.DEFAULT_FREE_TOKENS || "50000",
    10
  );

  return {
    provider,
    model,
    baseUrl,
    apiKey,
    projectId,
    defaultTokens: Number.isFinite(defaultTokens) ? defaultTokens : 50000,
    available: Boolean(apiKey),
  };
}

export async function getUserFromAuthHeader(
  authHeader: string | null
): Promise<{ id: string; email?: string } | null> {
  if (!authHeader?.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  const admin = getSupabaseAdmin();
  if (admin) {
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data.user) return null;
    return { id: data.user.id, email: data.user.email };
  }

  // Fallback to anon client if service role isn't configured yet
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  const pub = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await pub.auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email };
}

export async function getOrInitUserCredits(userId: string): Promise<{
  tokenBalance: number;
  tokensUsed: number;
  error?: string;
}> {
  const admin = getSupabaseAdmin();
  const { defaultTokens } = getHostedConfig();
  if (!admin) {
    return { tokenBalance: defaultTokens, tokensUsed: 0 };
  }

  const { data, error } = await admin
    .from("user_credits")
    .select("token_balance, tokens_used")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    console.error("Error fetching user_credits:", error.message);
    return { tokenBalance: 0, tokensUsed: 0, error: error.message };
  }

  if (data) {
    return {
      tokenBalance: data.token_balance ?? 0,
      tokensUsed: data.tokens_used ?? 0,
    };
  }

  const { data: inserted, error: insertErr } = await admin
    .from("user_credits")
    .insert({
      user_id: userId,
      token_balance: defaultTokens,
      tokens_used: 0,
    })
    .select("token_balance, tokens_used")
    .single();

  if (insertErr || !inserted) {
    console.error("Error initializing user_credits:", insertErr?.message);
    return { tokenBalance: defaultTokens, tokensUsed: 0 };
  }

  return {
    tokenBalance: inserted.token_balance,
    tokensUsed: inserted.tokens_used,
  };
}

export async function deductUserTokens(
  userId: string,
  amount: number
): Promise<{ tokenBalance: number; tokensUsed: number } | null> {
  const admin = getSupabaseAdmin();
  if (!admin || amount <= 0) return null;

  const current = await getOrInitUserCredits(userId);
  const nextBalance = Math.max(0, current.tokenBalance - amount);
  const nextUsed = current.tokensUsed + amount;

  const { error } = await admin
    .from("user_credits")
    .update({
      token_balance: nextBalance,
      tokens_used: nextUsed,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);

  if (error) {
    console.error("Error deducting tokens:", error.message);
    return null;
  }

  return { tokenBalance: nextBalance, tokensUsed: nextUsed };
}
