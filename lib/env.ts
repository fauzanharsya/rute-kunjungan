export class MissingEnvironmentVariableError extends Error {
  constructor(name: string) {
    super(`Missing required environment variable: ${name}`);
    this.name = "MissingEnvironmentVariableError";
  }
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim().length === 0) {
    throw new MissingEnvironmentVariableError(name);
  }
  return value;
}

function requirePublicEnv(name: string, value: string | undefined): string {
  if (!value || value.trim().length === 0) {
    throw new MissingEnvironmentVariableError(name);
  }
  return value;
}

export const env = {
  get databaseUrl(): string {
    return requireEnv("DATABASE_URL");
  },

  get directUrl(): string | undefined {
    return process.env.DIRECT_URL;
  },

  get supabaseUrl(): string {
    return requirePublicEnv(
      "NEXT_PUBLIC_SUPABASE_URL",
      process.env.NEXT_PUBLIC_SUPABASE_URL,
    );
  },

  get supabaseAnonKey(): string {
    return requirePublicEnv(
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    );
  },

  get supabaseServiceRoleKey(): string | undefined {
    return process.env.SUPABASE_SERVICE_ROLE_KEY;
  },

  get osrmBaseUrl(): string {
    return requireEnv("OSRM_BASE_URL");
  },

  get nominatimBaseUrl(): string {
    return requireEnv("NOMINATIM_BASE_URL");
  },

  get nominatimContactEmail(): string {
    return (
      process.env.NOMINATIM_CONTACT_EMAIL?.trim() || "contact@rutekunjungan.com"
    );
  },
};
