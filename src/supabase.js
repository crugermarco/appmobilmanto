import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://pvocemlngtffiiyacqyb.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB2b2NlbWxuZ3RmZmlpeWFjcXliIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU4NDg2NTQsImV4cCI6MjA5MTQyNDY1NH0.N5SMwhrTyGieUR1YytMifpqTArxqiZKOd1H8DVlPfco';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
  realtime: {
    params: {
      eventsPerSecond: 10
    }
  }
});
