import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { env } from "@/lib/env";
import type { User } from "@supabase/supabase-js";
import type { CookieOptions } from "@supabase/ssr/dist/main/types";

export async function createSupabaseServerClient() {
  const cookieStore = await cookies();

  return createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(
        cookiesToSet: { name: string; value: string; options: CookieOptions }[]
      ) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Component or route that cannot mutate cookies will
          // still receive the session via the returned client.
        }
      },
    },
  });
}

export async function getSession() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  return { session, error };
}

export async function getAuthenticatedUser(): Promise<User | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) return null;
  return user;
}

export async function requireAuthenticatedUser(): Promise<User> {
  const user = await getAuthenticatedUser();
  if (!user) {
    throw new AuthRequiredError();
  }
  return user;
}

export class AuthRequiredError extends Error {
  constructor(message = "Autentikasi diperlukan.") {
    super(message);
    this.name = "AuthRequiredError";
  }
}

export function isOwnedByUser(userId: string, recordOwnerId: string): boolean {
  return userId === recordOwnerId;
}

export function assertUserOwnsRecord(
  userId: string,
  recordOwnerId: string
): void {
  if (!isOwnedByUser(userId, recordOwnerId)) {
    throw new ForbiddenError();
  }
}

export class ForbiddenError extends Error {
  constructor(message = "Akses ditolak.") {
    super(message);
    this.name = "ForbiddenError";
  }
}
