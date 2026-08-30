import { NextResponse, type NextRequest } from "next/server";

import { createSupabaseServerClient } from "@/lib/auth/server";

export interface RecoveryCallbackAuthClient {
  exchangeCodeForSession: (code: string) => Promise<{ error: unknown }>;
  getUser: () => Promise<{
    data: { user: { id: string } | null };
    error: unknown;
  }>;
}

export interface RecoveryCallbackDependencies {
  createAuthClient: () => Promise<RecoveryCallbackAuthClient>;
}

async function createDefaultRecoveryAuthClient(): Promise<RecoveryCallbackAuthClient> {
  const supabase = await createSupabaseServerClient();
  return {
    exchangeCodeForSession: (code) =>
      supabase.auth.exchangeCodeForSession(code),
    getUser: () => supabase.auth.getUser(),
  };
}

const defaultDependencies: RecoveryCallbackDependencies = {
  createAuthClient: createDefaultRecoveryAuthClient,
};

function recoveryRedirect(requestUrl: string, pathname: string): NextResponse {
  const response = NextResponse.redirect(new URL(pathname, requestUrl));
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Expires", "0");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

function invalidRecoveryRedirect(requestUrl: string): NextResponse {
  return recoveryRedirect(
    requestUrl,
    "/forgot-password?status=invalid",
  );
}

export async function handleRecoveryCallback(
  request: NextRequest,
  dependencies: RecoveryCallbackDependencies = defaultDependencies,
): Promise<NextResponse> {
  const code = request.nextUrl.searchParams.get("code");
  if (!code) return invalidRecoveryRedirect(request.url);

  try {
    const auth = await dependencies.createAuthClient();
    const exchangeResult = await auth.exchangeCodeForSession(code);
    if (exchangeResult.error) return invalidRecoveryRedirect(request.url);

    const verification = await auth.getUser();
    if (verification.error || !verification.data.user) {
      return invalidRecoveryRedirect(request.url);
    }

    return recoveryRedirect(request.url, "/reset-password");
  } catch {
    return invalidRecoveryRedirect(request.url);
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  return handleRecoveryCallback(request);
}
