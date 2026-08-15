import { createBrowserClient } from "@supabase/ssr";
import type { User, Session } from "@supabase/supabase-js";
import { env } from "@/lib/env";

let browserClient: ReturnType<typeof createBrowserClient> | null = null;

export function createSupabaseBrowserClient() {
  if (browserClient) return browserClient;
  browserClient = createBrowserClient(
    env.supabaseUrl,
    env.supabaseAnonKey,
  );
  return browserClient;
}

export async function signInWithPassword(email: string, password: string) {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  return { data, error };
}

export async function signUp(email: string, password: string, fullName?: string) {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: fullName
      ? {
          data: { full_name: fullName.trim() },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        }
      : { emailRedirectTo: `${window.location.origin}/auth/callback` },
  });
  return { data, error };
}

export async function signOut(): Promise<void> {
  return signOutLocal();
}

export async function signOutLocal(): Promise<void> {
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) throw error;
  cleanupGuestAuthArtifacts();
}

export async function getCurrentSession(): Promise<{
  session: Session | null;
  error: Error | null;
}> {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.auth.getSession();
  return { session: data.session, error };
}

export async function getCurrentUser(): Promise<User | null> {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return data.user;
}

export async function cleanupSession(): Promise<void> {
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) throw error;
}

function cleanupGuestAuthArtifacts(): void {
  try {
    if (typeof localStorage !== "undefined") {
      const guestKey = "rutekunjungan.mode.v1";
      const stored = localStorage.getItem(guestKey);
      if (stored === "account") {
        localStorage.removeItem(guestKey);
      }
    }
  } catch {
  }
}
