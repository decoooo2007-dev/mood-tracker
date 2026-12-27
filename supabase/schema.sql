-- MoodFlow Authoritative Idempotent Schema (Project: kcklqdtxlnwkhkbhxfei)
-- Safe to run repeatedly: ZERO DROP TABLE statements.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  subscription_tier TEXT NOT NULL DEFAULT 'free'
    CHECK (subscription_tier IN ('free', 'monthly', 'yearly', 'lifetime')),
  token_version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT users_username_length CHECK (char_length(btrim(username)) BETWEEN 3 AND 30)
);

CREATE TABLE IF NOT EXISTS public.mood_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  time TEXT NOT NULL DEFAULT '',
  mood TEXT NOT NULL CHECK (mood IN ('Happy', 'Calm', 'Sad', 'Frustrated', 'Tired')),
  intensity INTEGER NOT NULL DEFAULT 50 CHECK (intensity >= 0 AND intensity <= 100),
  text TEXT NOT NULL DEFAULT '',
  tags TEXT[] NOT NULL DEFAULT '{}',
  sentiment_score DOUBLE PRECISION DEFAULT 0,
  sentiment_keywords TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  theme TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('dark', 'light')),
  notifications BOOLEAN NOT NULL DEFAULT TRUE,
  reminder_time TEXT NOT NULL DEFAULT '21:00',
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'ar')),
  export_format TEXT NOT NULL DEFAULT 'json' CHECK (export_format IN ('json', 'csv', 'pdf')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_lower
  ON public.users (LOWER(username));

CREATE INDEX IF NOT EXISTS idx_mood_entries_user_date
  ON public.mood_entries (user_id, date DESC, created_at DESC);

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users FORCE ROW LEVEL SECURITY;

ALTER TABLE public.mood_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mood_entries FORCE ROW LEVEL SECURITY;

ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings FORCE ROW LEVEL SECURITY;

REVOKE ALL ON public.users FROM anon, authenticated;
REVOKE ALL ON public.mood_entries FROM anon, authenticated;
REVOKE ALL ON public.user_settings FROM anon, authenticated;

GRANT ALL ON public.users, public.mood_entries, public.user_settings TO service_role;

DROP POLICY IF EXISTS "service_role_all_users" ON public.users;
CREATE POLICY "service_role_all_users"
  ON public.users FOR ALL TO service_role
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_all_mood_entries" ON public.mood_entries;
CREATE POLICY "service_role_all_mood_entries"
  ON public.mood_entries FOR ALL TO service_role
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_all_user_settings" ON public.user_settings;
CREATE POLICY "service_role_all_user_settings"
  ON public.user_settings FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- ============================================================================
-- Anonymous Community Achievement Board (Zero-PII Public Projection)
-- ============================================================================
-- Stores ONLY opt-in anonymous handles and numeric aggregated wellness deltas.
-- Real usernames, emails, and encrypted journal notes are NEVER stored here or
-- exposed by any public leaderboard endpoint.

CREATE TABLE IF NOT EXISTS public.leaderboard_profiles (
  user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  anonymous_alias TEXT UNIQUE NOT NULL,
  is_opted_in BOOLEAN NOT NULL DEFAULT FALSE,
  consistency_entries INTEGER NOT NULL DEFAULT 0,
  active_days INTEGER NOT NULL DEFAULT 0,
  current_streak INTEGER NOT NULL DEFAULT 0,
  baseline_wellness DOUBLE PRECISION NOT NULL DEFAULT 50,
  recent_wellness DOUBLE PRECISION NOT NULL DEFAULT 50,
  improvement_delta DOUBLE PRECISION NOT NULL DEFAULT 0,
  qualified_for_growth BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT leaderboard_alias_length CHECK (char_length(btrim(anonymous_alias)) BETWEEN 3 AND 20)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_leaderboard_alias_lower
  ON public.leaderboard_profiles (LOWER(anonymous_alias));

CREATE INDEX IF NOT EXISTS idx_leaderboard_opted_entries
  ON public.leaderboard_profiles (is_opted_in, consistency_entries DESC, current_streak DESC);

CREATE INDEX IF NOT EXISTS idx_leaderboard_opted_growth
  ON public.leaderboard_profiles (is_opted_in, qualified_for_growth, improvement_delta DESC);

ALTER TABLE public.leaderboard_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leaderboard_profiles FORCE ROW LEVEL SECURITY;

REVOKE ALL ON public.leaderboard_profiles FROM anon, authenticated;
GRANT ALL ON public.leaderboard_profiles TO service_role;

DROP POLICY IF EXISTS "service_role_all_leaderboard_profiles" ON public.leaderboard_profiles;
CREATE POLICY "service_role_all_leaderboard_profiles"
  ON public.leaderboard_profiles FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- ============================================================================
-- Supabase Vault (Encrypted Secrets Hardening — cybersecurity-hub Standard)
-- ============================================================================
-- Stores third-party provider keys (e.g., GEMINI_API_KEY, RESEND_API_KEY,
-- KEEP_ALIVE_SECRET, future PAYMOB_API_KEY) encrypted at rest via pgsodium /
-- supabase_vault. Strictly locked to service_role; anon & authenticated roles
-- have ZERO access to vault tables or secret reader functions.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_available_extensions WHERE name = 'supabase_vault'
  ) THEN
    CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA vault;
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    -- Gracefully skip if running on a local Postgres instance without supabase_vault
    NULL;
END $$;

CREATE OR REPLACE FUNCTION public.get_vault_secret(secret_name TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  secret_value TEXT;
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'vault'
      AND table_name = 'decrypted_secrets'
  ) THEN
    EXECUTE
      'SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = $1 LIMIT 1'
      INTO secret_value
      USING secret_name;
  END IF;
  RETURN secret_value;
END;
$$;

REVOKE ALL ON FUNCTION public.get_vault_secret(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_vault_secret(TEXT) TO service_role;

-- ============================================================================
-- v4 Phase 1 Security Additions (Idempotent)
-- ============================================================================

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 1;

ALTER TABLE public.mood_entries
  ADD COLUMN IF NOT EXISTS client_entry_id TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'mood_entries_client_entry_id_len'
      AND conrelid = 'public.mood_entries'::regclass
  ) THEN
    ALTER TABLE public.mood_entries
      ADD CONSTRAINT mood_entries_client_entry_id_len
        CHECK (client_entry_id IS NULL OR char_length(client_entry_id) BETWEEN 8 AND 128);
  END IF;

  -- Non-partial UNIQUE constraint (required for PostgREST onConflict: "user_id,client_entry_id")
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'mood_entries_user_client_entry_id_key'
      AND conrelid = 'public.mood_entries'::regclass
  ) THEN
    ALTER TABLE public.mood_entries
      ADD CONSTRAINT mood_entries_user_client_entry_id_key
        UNIQUE (user_id, client_entry_id);
  END IF;
END $$;

CREATE UNLOGGED TABLE IF NOT EXISTS public.rate_limit_buckets (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 1,
  reset_at TIMESTAMPTZ NOT NULL
) WITH (fillfactor = 80);

CREATE INDEX IF NOT EXISTS idx_rate_limit_buckets_reset_at
  ON public.rate_limit_buckets (reset_at);

ALTER TABLE public.rate_limit_buckets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limit_buckets FORCE ROW LEVEL SECURITY;

REVOKE ALL ON public.rate_limit_buckets FROM anon, authenticated;
GRANT ALL ON public.rate_limit_buckets TO service_role;

DROP POLICY IF EXISTS "service_role_all_rate_limit_buckets" ON public.rate_limit_buckets;
CREATE POLICY "service_role_all_rate_limit_buckets"
  ON public.rate_limit_buckets FOR ALL TO service_role
  USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.check_rate_limit_rpc(
  p_key TEXT,
  p_limit INTEGER DEFAULT 10,
  p_window_ms BIGINT DEFAULT 900000
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now TIMESTAMPTZ := NOW();
  v_safe_limit INTEGER := GREATEST(1, COALESCE(p_limit, 10));
  v_safe_window_ms BIGINT := GREATEST(1000, COALESCE(p_window_ms, 900000));
  v_window_interval INTERVAL := make_interval(secs => v_safe_window_ms::double precision / 1000.0);
  v_count INTEGER;
  v_reset_at TIMESTAMPTZ;
BEGIN
  IF random() < 0.05 THEN
    DELETE FROM public.rate_limit_buckets
    WHERE key IN (
      SELECT key
      FROM public.rate_limit_buckets
      WHERE reset_at < v_now
      ORDER BY reset_at ASC
      LIMIT 200
      FOR UPDATE SKIP LOCKED
    );
  END IF;

  INSERT INTO public.rate_limit_buckets (key, count, reset_at)
  VALUES (p_key, 1, v_now + v_window_interval)
  ON CONFLICT (key) DO UPDATE SET
    count = CASE
      WHEN public.rate_limit_buckets.reset_at <= v_now THEN 1
      ELSE public.rate_limit_buckets.count + 1
    END,
    reset_at = CASE
      WHEN public.rate_limit_buckets.reset_at <= v_now THEN v_now + v_window_interval
      ELSE public.rate_limit_buckets.reset_at
    END
  RETURNING count, reset_at INTO v_count, v_reset_at;

  RETURN jsonb_build_object(
    'allowed', v_count <= v_safe_limit,
    'remaining', GREATEST(0, v_safe_limit - v_count),
    'reset_at', FLOOR(EXTRACT(EPOCH FROM v_reset_at) * 1000)::bigint
  );
END;
$$;

REVOKE ALL ON FUNCTION public.check_rate_limit_rpc(TEXT, INTEGER, BIGINT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit_rpc(TEXT, INTEGER, BIGINT) TO service_role;
