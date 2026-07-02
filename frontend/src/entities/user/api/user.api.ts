import apiClient from "@/shared/api/apiClient";

export type Role = {
  id: number;
  roleName: string;
};

type RolesResponse = {
  success: boolean;
  data: Role[];
};

export async function getRoles(): Promise<Role[]> {
  const response = await apiClient.get<RolesResponse>("/api/roles/");
  return response.data.data;
}
