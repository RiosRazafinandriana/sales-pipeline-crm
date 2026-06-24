import { supabase } from '../config/supabaseClient.js';

export const findleadsCvBrute = async () => {
    const { data, error } = await supabase
     .from('leads_cv_brute')
     .select('*')

     if (error) {
        throw new Error(`[Repository Error] ${error.message}`);
     }

     return data
}