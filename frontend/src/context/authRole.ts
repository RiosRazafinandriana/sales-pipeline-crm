import { supabase } from "../config/supabaseClient";

type RoleRecord = {
  role_name?: string | null;
};

type UserRoleRecord = {
  roles?: RoleRecord | RoleRecord[] | null;
};

function readRoleName(roles: UserRoleRecord["roles"]) {
  if (Array.isArray(roles)) {
    return roles[0]?.role_name ?? null;
  }

  return roles?.role_name ?? null;
}

export async function getUserRole(userId: string) {
  const { data, error } = await supabase
    .from("utilisateurs")
    .select("roles(role_name)")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    console.error("Erreur lors de la recuperation du role:", error.message);
    return null;
  }

  return readRoleName((data as UserRoleRecord | null)?.roles ?? null);
}
