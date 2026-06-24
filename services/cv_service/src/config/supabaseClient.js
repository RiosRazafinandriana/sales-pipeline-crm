import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
// const supabaseKey = process.env.SUPABASE_ANON_KEY;
const adminKey = process.env.SUPABASE_SERVICE_ROLE_KEY

//export const supabase = createClient(supabaseUrl, supabaseKey, adminKey);
export const supabase = createClient(supabaseUrl, adminKey);