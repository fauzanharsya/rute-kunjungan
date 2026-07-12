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

export const env = {
  get databaseUrl(): string {
    return requireEnv("DATABASE_URL");
  },

  get directUrl(): string | undefined {
    return process.env.DIRECT_URL;
  },

  get supabaseUrl(): string {
    return requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  },

  get supabaseAnonKey(): string {
    return requireEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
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
};
