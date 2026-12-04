/** Supabase settings. Accepts the new key names (publishable/secret) and the older ones (anon/service_role). */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** False until .env.local (or Vercel env vars) are filled in: the public site then falls back to built-in content. */
export const hasSupabase = () => Boolean(SUPABASE_URL && SUPABASE_PUBLIC_KEY);
