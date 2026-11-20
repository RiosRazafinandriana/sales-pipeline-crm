import type { SupabaseClient } from '@supabase/supabase-js';

export async function hasActiveOwnedProject(
  supabase: SupabaseClient,
  accountId: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from('projects')
    .select('id')
    .eq('account_id', accountId)
    .eq('status', 'active')
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(
      `[ActiveProjectAccess] hasActiveOwnedProject: ${error.message}`,
    );
  }

  return Boolean(data);
}
