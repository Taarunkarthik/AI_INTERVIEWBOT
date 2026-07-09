const { Client } = require('pg');

const client = new Client({
  host: 'db.eiuhjnbqfwaaqeriqwmz.supabase.co',
  port: 6543,
  user: 'postgres',
  password: 'Taarunkarthik',
  database: 'postgres',
});

const sql = `
-- Drop triggers if they exist
DROP TRIGGER IF EXISTS on_auth_user_created_before ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_created_after ON auth.users;

-- Create public.users table
CREATE TABLE IF NOT EXISTS public.users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  role text NOT NULL CHECK (role IN ('candidate', 'admin')) DEFAULT 'candidate',
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create schedules table
CREATE TABLE IF NOT EXISTS public.schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  start_time timestamp with time zone NOT NULL,
  end_time timestamp with time zone NOT NULL,
  status text NOT NULL CHECK (status IN ('pending', 'completed')) DEFAULT 'pending'
);

-- Create interviews table
CREATE TABLE IF NOT EXISTS public.interviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  schedule_id uuid REFERENCES public.schedules(id) ON DELETE SET NULL,
  resume_url text,
  status text NOT NULL CHECK (status IN ('scheduled', 'in_progress', 'completed')) DEFAULT 'scheduled',
  started_at timestamp with time zone,
  completed_at timestamp with time zone
);

-- Create admin_results table
CREATE TABLE IF NOT EXISTS public.admin_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  interview_id uuid REFERENCES public.interviews(id) ON DELETE CASCADE UNIQUE NOT NULL,
  video_url text,
  transcript jsonb DEFAULT '[]'::jsonb,
  ai_score integer CHECK (ai_score >= 0 AND ai_score <= 100),
  strengths text,
  weaknesses text,
  recommendation text CHECK (recommendation IN ('hire', 'no-hire'))
);

-- Create or replace function to atomically append JSONB transcript entries
CREATE OR REPLACE FUNCTION public.append_admin_transcript(
  interview_id uuid,
  new_entries jsonb
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
AS $$
  UPDATE public.admin_results
  SET transcript = COALESCE(transcript, '[]'::jsonb) || new_entries
  WHERE admin_results.interview_id = interview_id;
$$;

-- Create user creation triggers
CREATE OR REPLACE FUNCTION public.handle_new_user_before()
RETURNS trigger AS $$
BEGIN
  -- Default role in app_metadata is candidate if not set
  IF new.raw_app_meta_data IS NULL OR NOT (new.raw_app_meta_data ? 'role') THEN
    new.raw_app_meta_data := coalesce(new.raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', 'candidate');
  END IF;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created_before
  BEFORE INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_before();

CREATE OR REPLACE FUNCTION public.handle_new_user_after()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.users (id, email, role)
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_app_meta_data->>'role', 'candidate')
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      role = EXCLUDED.role;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created_after
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_after();

-- Enable Row Level Security
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_results ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to prevent conflicts
DROP POLICY IF EXISTS "Users can read own row" ON public.users;
DROP POLICY IF EXISTS "Admins have full access to users" ON public.users;
DROP POLICY IF EXISTS "Candidates can read own schedules" ON public.schedules;
DROP POLICY IF EXISTS "Candidates can insert own schedules" ON public.schedules;
DROP POLICY IF EXISTS "Admins have full access to schedules" ON public.schedules;
DROP POLICY IF EXISTS "Candidates can read own interviews" ON public.interviews;
DROP POLICY IF EXISTS "Candidates can update own interviews" ON public.interviews;
DROP POLICY IF EXISTS "Admins have full access to interviews" ON public.interviews;
DROP POLICY IF EXISTS "Admins have full access to admin_results" ON public.admin_results;

-- Create RLS Policies
CREATE POLICY "Users can read own row" ON public.users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Admins have full access to users" ON public.users FOR ALL USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

CREATE POLICY "Candidates can read own schedules" ON public.schedules FOR SELECT USING (candidate_id = auth.uid());
CREATE POLICY "Candidates can insert own schedules" ON public.schedules FOR INSERT WITH CHECK (candidate_id = auth.uid());
CREATE POLICY "Admins have full access to schedules" ON public.schedules FOR ALL USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

CREATE POLICY "Candidates can read own interviews" ON public.interviews FOR SELECT USING (candidate_id = auth.uid());
CREATE POLICY "Candidates can update own interviews" ON public.interviews FOR UPDATE USING (candidate_id = auth.uid());
CREATE POLICY "Admins have full access to interviews" ON public.interviews FOR ALL USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

CREATE POLICY "Admins have full access to admin_results" ON public.admin_results FOR ALL USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Function to set custom role for testing / admin creation
CREATE OR REPLACE FUNCTION public.set_user_role(user_email text, new_role text)
RETURNS void AS $$
BEGIN
  -- Update auth.users
  UPDATE auth.users
  SET raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', new_role)
  WHERE email = user_email;

  -- Update public.users
  UPDATE public.users
  SET role = new_role
  WHERE email = user_email;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
`;

async function run() {
  try {
    console.log('Connecting to database...');
    await client.connect();
    console.log('Connected!');
    
    console.log('Running schema migrations...');
    await client.query(sql);
    console.log('Database schema created successfully!');
    
    await client.end();
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  }
}

run();
