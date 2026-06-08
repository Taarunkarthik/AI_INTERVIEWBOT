-- Supabase RLS policy for admin-only access to admin_results
-- Apply via psql or Supabase SQL editor

ALTER TABLE IF EXISTS admin_results ENABLE ROW LEVEL SECURITY;

-- Allow admins full access based on JWT app_metadata.role claim
CREATE POLICY IF NOT EXISTS "Admins have full access"
ON admin_results
FOR ALL
USING ( (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin' );

-- Notes:
-- 1) Ensure your Supabase Auth issues JWTs with `app_metadata.role` set for admin users.
-- 2) If you need finer-grained controls (e.g., admins only for certain organizations), extend the USING clause.
