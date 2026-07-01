import { supabase } from "@/shared/api/supabaseClient";
import apiClient from "@/shared/api/apiClient";
import type { UserRoleRecord } from "../model/user.types";

export type Role = {
  id: number;
  roleName: string;
};

type RolesResponse = {
  success: boolean;
  data: Role[];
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

export async function getRoles(): Promise<Role[]> {
  const response = await apiClient.get<RolesResponse>("/api/roles/");
  return response.data.data;
}
