
import { createClient } from '@supabase/supabase-js';

export const supabaseUrl = 'https://gnrvggmgjvjbmudyjxsr.supabase.co';

export const supabaseKey = 'sb_publishable_NWl0tl5qyJaNAUDB_Kzuvw_PcER9ny9';

export const supabase = createClient(
  supabaseUrl,
  supabaseKey
);
