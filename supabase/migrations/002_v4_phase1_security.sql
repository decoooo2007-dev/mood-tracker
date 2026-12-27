-- MoodFlow v4 Phase 1 Security Migration (Idempotent, Zero Data Loss)
-- Adds token_version for global session revocation, client_entry_id for
-- idempotent offline/import upserts, and UNLOGGED rate_limit_buckets with
-- atomic check_rate_limit_rpc using FOR UPDATE SKIP LOCKED pruning.

BEGIN;

-- 1. Session revocation counter on public.users
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 1;

-- 2. Idempotent client_entry_id on public.mood_entries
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

-- 3. UNLOGGED rate limit buckets table (zero WAL amplification, fillfactor=80 for HOT updates)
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

-- 4. Atomic rate limit RPC with safe numeric interval math & SKIP LOCKED pruning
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
  -- Opportunistic bounded pruning of expired buckets without lock contention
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

-- 5. Default theme alignment ('light' matches MoodFlow v5 Mashrabiya Arcade default)
ALTER TABLE public.user_settings
  ALTER COLUMN theme SET DEFAULT 'light';

-- 6. Atomic token_version increment RPC for global session revocation
CREATE OR REPLACE FUNCTION public.increment_token_version(p_user_id UUID)
RETURNS INTEGER
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  UPDATE public.users
  SET token_version = COALESCE(token_version, 1) + 1,
      updated_at = NOW()
  WHERE id = p_user_id
  RETURNING token_version;
$$;

REVOKE ALL ON FUNCTION public.increment_token_version(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_token_version(UUID) TO service_role;

COMMIT;
