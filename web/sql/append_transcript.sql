-- Function to atomically append JSONB transcript entries to admin_results.transcript
CREATE OR REPLACE FUNCTION public.append_admin_transcript(
  interview_id uuid,
  new_entries jsonb
)
RETURNS void
LANGUAGE sql
AS $$
  UPDATE admin_results
  SET transcript = COALESCE(transcript, '[]'::jsonb) || new_entries
  WHERE admin_results.interview_id = interview_id;
$$;

-- Usage: SELECT public.append_admin_transcript('INTERVIEW_UUID', '[{"speaker":"candidate","text":"Hello"}]'::jsonb);
