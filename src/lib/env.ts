export function requireEnv(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const env = {
  get googleCivicApiKey() {
    return requireEnv("GOOGLE_CIVIC_API_KEY");
  },
  get nySenateApiKey() {
    return requireEnv("NYSENATE_API_KEY");
  },
  get geminiApiKey() {
    return requireEnv("GEMINI_API_KEY");
  },
  get supabaseUrl() {
    return requireEnv("SUPABASE_URL");
  },
  get supabaseAnonKey() {
    return requireEnv("SUPABASE_ANON_KEY");
  },
  get supabaseServiceRoleKey() {
    return requireEnv("SUPABASE_SERVICE_ROLE_KEY");
  },
  get refreshSecret() {
    return process.env.REFRESH_SECRET ?? "";
  }
};

export function getSessionYear(date = new Date()) {
  const year = date.getFullYear();
  return year % 2 === 0 ? year - 1 : year;
}
