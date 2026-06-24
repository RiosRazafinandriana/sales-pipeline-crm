// communication bd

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


export const findNewLeadsCvQualifier = async (isoDate) => {
   const { count, error } = await supabase
        .from('leads_cv_brute')
        .select('id', { count: 'exact', head: true })
        .gte('created_time', isoDate);

    if (error) {
        throw new Error(`[Repository Error] ${error.message}`);
    }

    return count || 0;
}