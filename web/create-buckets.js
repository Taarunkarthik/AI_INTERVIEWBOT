const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://eiuhjnbqfwaaqeriqwmz.supabase.co';
const supabaseServiceRoleKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpdWhqbmJxZndhYXFlcmlxd216Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4MDkyNzk0OCwiZXhwIjoyMDk2NTAzOTQ4fQ.KDE3xPfSzEHC0QQ0H0eU0M42BtfhxRaaeVFCK_6NHzU';

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

async function run() {
  try {
    console.log('Creating storage buckets...');
    
    // Create 'resumes' bucket
    const { data: resumesData, error: resumesErr } = await supabase.storage.createBucket('resumes', {
      public: true,
      allowedMimeTypes: ['application/pdf'],
    });
    if (resumesErr) {
      console.log('Resumes bucket creation note:', resumesErr.message);
    } else {
      console.log('Resumes bucket created successfully.');
    }

    // Create 'recordings' bucket
    const { data: recordingsData, error: recordingsErr } = await supabase.storage.createBucket('recordings', {
      public: true,
      allowedMimeTypes: ['video/mp4'],
    });
    if (recordingsErr) {
      console.log('Recordings bucket creation note:', recordingsErr.message);
    } else {
      console.log('Recordings bucket created successfully.');
    }

    console.log('Storage buckets check complete!');
  } catch (err) {
    console.error('Error creating buckets:', err);
  }
}

run();
