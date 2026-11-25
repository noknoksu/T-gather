import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://momvpokvyahdkhvmjbji.supabase.co';
const SUPABASE_KEY = 'sb_publishable_gS0wHX_u_-gwBrhLZutikA_JShnToxA';

export const db = createClient(SUPABASE_URL, SUPABASE_KEY);