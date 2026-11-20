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

export async function hasActiveAssignedProject(
  supabase: SupabaseClient,
  commercialId: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from('commercial_projects')
    .select('project_id, projects!inner(id)')
    .eq('commercial_id', commercialId)
    .eq('projects.status', 'active')
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(
      `[ActiveProjectAccess] hasActiveAssignedProject: ${error.message}`,
    );
  }

  return Boolean(data);
}
