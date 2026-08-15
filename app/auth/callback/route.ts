import { NextResponse, type NextRequest } from "next/server";

import { resolveAuthCallbackRedirect } from "@/lib/auth/callback";
import { createSupabaseServerClient } from "@/lib/auth/server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const redirectPath = resolveAuthCallbackRedirect(
    request.nextUrl.searchParams.get("next"),
  );

  if (!code) {
    const failure = new URL("/login", request.url);
    failure.searchParams.set("authError", "confirmation_invalid");
    return NextResponse.redirect(failure);
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    const failure = new URL("/login", request.url);
    failure.searchParams.set("authError", "confirmation_failed");
    return NextResponse.redirect(failure);
  }

  return NextResponse.redirect(new URL(redirectPath, request.url));
}
