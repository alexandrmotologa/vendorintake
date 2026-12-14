-- Isolated schema and tables for VendorIntake on Supabase Postgres.
-- Configure environment variables in Vercel / .env.local:
--   SUPABASE_URL, SUPABASE_API_KEY, VENDORINTAKE_SERVER_DB_SECRET

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE SCHEMA IF NOT EXISTS vendorintake_internal;
REVOKE ALL ON SCHEMA vendorintake_internal FROM PUBLIC;
GRANT USAGE ON SCHEMA vendorintake_internal TO anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS vendorintake_internal.app_config (
  key text PRIMARY KEY,
  secret_hash text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON TABLE vendorintake_internal.app_config FROM PUBLIC, anon, authenticated;
ALTER TABLE vendorintake_internal.app_config ENABLE ROW LEVEL SECURITY;

-- Populate server secret hash (lowercase hex SHA-256 of VENDORINTAKE_SERVER_DB_SECRET):
-- INSERT INTO vendorintake_internal.app_config (key, secret_hash)
-- VALUES ('server_secret', '<SHA256_OF_VENDORINTAKE_SERVER_DB_SECRET>')
-- ON CONFLICT (key) DO UPDATE SET secret_hash = EXCLUDED.secret_hash, updated_at = now();

CREATE OR REPLACE FUNCTION vendorintake_internal.verify_server_secret()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  provided text;
  expected_hash text;
BEGIN
  provided := coalesce(current_setting('request.headers', true)::jsonb ->> 'x-vendorintake-server-secret', '');
  IF provided = '' THEN
    RETURN false;
  END IF;
  SELECT secret_hash INTO expected_hash
  FROM vendorintake_internal.app_config
  WHERE key = 'server_secret'
  LIMIT 1;
  IF expected_hash IS NULL THEN
    RETURN false;
  END IF;
  RETURN encode(extensions.digest(convert_to(provided, 'UTF8'), 'sha256'), 'hex') = expected_hash;
END;
$$;

REVOKE ALL ON FUNCTION vendorintake_internal.verify_server_secret() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION vendorintake_internal.verify_server_secret() TO anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.vendorintake_workspaces (
  id text PRIMARY KEY,
  version int NOT NULL DEFAULT 1,
  policy jsonb NOT NULL,
  metrics jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.vendorintake_catalog (
  workspace_id text NOT NULL REFERENCES public.vendorintake_workspaces(id) ON DELETE CASCADE,
  id text NOT NULL,
  tool_name text NOT NULL,
  vendor_name text NOT NULL,
  vendor_domain text NOT NULL,
  category text NOT NULL,
  capability_tags jsonb NOT NULL DEFAULT '[]'::jsonb,
  licensed_seats int NOT NULL,
  active_seats int NOT NULL,
  annual_cost_usd numeric(12, 2) NOT NULL,
  owner_team text NOT NULL,
  approved_until text NOT NULL,
  notes text NOT NULL DEFAULT '',
  sort_order int NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, id)
);

CREATE TABLE IF NOT EXISTS public.vendorintake_intakes (
  workspace_id text NOT NULL REFERENCES public.vendorintake_workspaces(id) ON DELETE CASCADE,
  id text NOT NULL,
  tool_name text NOT NULL,
  vendor_name text NOT NULL,
  vendor_domain text NOT NULL,
  requesting_team text NOT NULL,
  requester_name text NOT NULL,
  category text NOT NULL,
  capability_tags jsonb NOT NULL DEFAULT '[]'::jsonb,
  annual_cost_usd numeric(12, 2) NOT NULL,
  requested_seats int NOT NULL,
  sensitivity_tier text NOT NULL,
  uses_ai_model boolean NOT NULL DEFAULT true,
  document_name text NOT NULL,
  document_text text NOT NULL,
  controls jsonb NOT NULL DEFAULT '[]'::jsonb,
  base_risk_score int NOT NULL,
  final_risk_score int NOT NULL,
  risk_tier text NOT NULL,
  auto_blocked boolean NOT NULL DEFAULT false,
  auto_block_reasons jsonb NOT NULL DEFAULT '[]'::jsonb,
  unverified_quote_count int NOT NULL DEFAULT 0,
  overlap_alert jsonb,
  gates jsonb NOT NULL,
  status text NOT NULL,
  ai_engine text NOT NULL DEFAULT 'deterministic-fallback',
  summary_note text NOT NULL DEFAULT '',
  created_at text NOT NULL,
  updated_at text NOT NULL,
  PRIMARY KEY (workspace_id, id)
);

CREATE TABLE IF NOT EXISTS public.vendorintake_audit_log (
  workspace_id text NOT NULL REFERENCES public.vendorintake_workspaces(id) ON DELETE CASCADE,
  id text NOT NULL,
  timestamp text NOT NULL,
  actor text NOT NULL,
  actor_name text NOT NULL,
  workflow text NOT NULL,
  summary text NOT NULL,
  minutes_saved int NOT NULL DEFAULT 0,
  PRIMARY KEY (workspace_id, id)
);

CREATE TABLE IF NOT EXISTS public.vendorintake_outbox (
  workspace_id text NOT NULL REFERENCES public.vendorintake_workspaces(id) ON DELETE CASCADE,
  id text NOT NULL,
  timestamp text NOT NULL,
  channel text NOT NULL,
  recipient text NOT NULL,
  subject text NOT NULL,
  body_preview text NOT NULL,
  payload_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  delivery_status text NOT NULL,
  workflow text NOT NULL,
  PRIMARY KEY (workspace_id, id)
);

CREATE TABLE IF NOT EXISTS public.vendorintake_rate_limits (
  key text PRIMARY KEY,
  window_hits bigint[] NOT NULL DEFAULT '{}'::bigint[],
  day_key text NOT NULL,
  day_count int NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.vendorintake_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendorintake_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendorintake_intakes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendorintake_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendorintake_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendorintake_rate_limits ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.vendorintake_workspaces TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vendorintake_catalog TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vendorintake_intakes TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vendorintake_audit_log TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vendorintake_outbox TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vendorintake_rate_limits TO anon, authenticated, service_role;

CREATE POLICY vendorintake_workspaces_server_only ON public.vendorintake_workspaces
  FOR ALL TO anon, authenticated
  USING (vendorintake_internal.verify_server_secret())
  WITH CHECK (vendorintake_internal.verify_server_secret());

CREATE POLICY vendorintake_catalog_server_only ON public.vendorintake_catalog
  FOR ALL TO anon, authenticated
  USING (vendorintake_internal.verify_server_secret())
  WITH CHECK (vendorintake_internal.verify_server_secret());

CREATE POLICY vendorintake_intakes_server_only ON public.vendorintake_intakes
  FOR ALL TO anon, authenticated
  USING (vendorintake_internal.verify_server_secret())
  WITH CHECK (vendorintake_internal.verify_server_secret());

CREATE POLICY vendorintake_audit_server_only ON public.vendorintake_audit_log
  FOR ALL TO anon, authenticated
  USING (vendorintake_internal.verify_server_secret())
  WITH CHECK (vendorintake_internal.verify_server_secret());

CREATE POLICY vendorintake_outbox_server_only ON public.vendorintake_outbox
  FOR ALL TO anon, authenticated
  USING (vendorintake_internal.verify_server_secret())
  WITH CHECK (vendorintake_internal.verify_server_secret());

CREATE POLICY vendorintake_rate_limits_server_only ON public.vendorintake_rate_limits
  FOR ALL TO anon, authenticated
  USING (vendorintake_internal.verify_server_secret())
  WITH CHECK (vendorintake_internal.verify_server_secret());
