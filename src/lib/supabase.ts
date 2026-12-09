import { createClient, SupabaseClient } from "@supabase/supabase-js";

if (typeof window === "undefined" && !process.env.NEXT_PUBLIC_SUPABASE_URL) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require("dotenv").config();
  } catch {}
}

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  "https://placeholder-project.supabase.co";

const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  "placeholder-anon-key";

const rawServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
const isPostgresUrl = rawServiceKey?.startsWith("postgresql://") || rawServiceKey?.startsWith("postgres://");
const hasValidServiceRoleKey = Boolean(rawServiceKey && !isPostgresUrl);

/**
 * Public Supabase Client (Used in Browser and Public Server Queries)
 */
export const supabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: false,
  },
});

/**
 * Privileged Supabase Admin Client (Server-only; never falls back to anon key).
 * Throws immediately if called without a valid SUPABASE_SERVICE_ROLE_KEY.
 */
const _supabaseAdminInstance: SupabaseClient | null = hasValidServiceRoleKey
  ? createClient(supabaseUrl, rawServiceKey!, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  : null;

export const supabaseAdmin: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    if (!_supabaseAdminInstance) {
      throw new Error(
        "CRITICAL SECURITY: SUPABASE_SERVICE_ROLE_KEY is missing or invalid. Privileged database operations cannot fall back to the anon key."
      );
    }
    const val = (_supabaseAdminInstance as unknown as Record<PropertyKey, unknown>)[prop];
    return typeof val === "function" ? val.bind(_supabaseAdminInstance) : val;
  },
});

/**
 * Helper to get a Browser-configured Supabase Client for OAuth & Client-side auth
 */
let browserClientInstance: SupabaseClient | null = null;

export function getSupabaseBrowserClient(): SupabaseClient {
  if (typeof window === "undefined") {
    return supabase;
  }
  if (!browserClientInstance) {
    browserClientInstance = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return browserClientInstance;
}

/**
 * Helper to check if Supabase is properly configured with live credentials
 */
export function isSupabaseConfigured(): boolean {
  return (
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) &&
    !process.env.NEXT_PUBLIC_SUPABASE_URL?.includes("placeholder-project")
  );
}

