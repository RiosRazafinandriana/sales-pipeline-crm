export const SUPABASE_CLIENT = 'SUPABASE_CLIENT';
import { createClient } from "@supabase/supabase-js";

export const supabaseProviders = [
  {
    provide: SUPABASE_CLIENT,
    useFactory: () => {
        const supabaseUrl = process.env.SUPABASE_URL
        const adminKey = process.env.SUPABASE_SERVICE_ROLE_KEY

        if (!supabaseUrl || !adminKey) {
            throw new Error('Env Var missing')
        }

      return createClient(supabaseUrl, adminKey);
    },
  },
];
