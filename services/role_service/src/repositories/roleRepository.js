import { supabase } from '../config/supabaseClient.js';

export const findRoles = async () => {
  const { data, error } = await supabase
    .from('roles')
    .select('*');

  if (error) {
    throw new Error(`[Repository Error] ${error.message}`);
  }

  return data;
};