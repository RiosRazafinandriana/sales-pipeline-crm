import { supabase } from '../config/supabaseClient.js';

export const findleadsCvQualifier = async () => {
    const { data, error } = await supabase
     .from('Leads_qualifier_cv')
     .select('*')

     if (error) {
        throw new Error(`[Repository Error] ${error.message}`);
     }

     return data
}