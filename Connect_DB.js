import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://momvpokvyahdkhvmjbji.supabase.co';
const SUPABASE_KEY = process.env.SUPA_BASE_KEY;

export const db = createClient(SUPABASE_URL, SUPABASE_KEY);