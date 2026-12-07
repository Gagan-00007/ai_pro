import { NextRequest } from "next/server";
import {
  getHostedConfig,
  getOrInitUserCredits,
  getSupabaseAdmin,
  getUserFromAuthHeader,
} from "@/lib/supabaseAdmin";

export async function GET(req: NextRequest) {
  const hosted = getHostedConfig();
  const user = await getUserFromAuthHeader(req.headers.get("authorization"));

  if (!user) {
    return Response.json(
      {
        authenticated: false,
        tokenBalance: null,
        tokensUsed: 0,
        hostedAvailable: hosted.available,
        hostedProvider: hosted.provider,
        hostedModel: hosted.model,
        adminConfigured: Boolean(getSupabaseAdmin()),
      },
      { status: 200 }
    );
  }

  const credits = await getOrInitUserCredits(user.id);
  return Response.json({
    authenticated: true,
    tokenBalance: credits.tokenBalance,
    tokensUsed: credits.tokensUsed,
    error: credits.error || null,
    hostedAvailable: hosted.available,
    hostedProvider: hosted.provider,
    hostedModel: hosted.model,
    adminConfigured: Boolean(getSupabaseAdmin()),
  });
}
