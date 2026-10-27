import { isAxiosError } from "axios";
import apiClient from "@/shared/api/apiClient";
import type {
  AdminUser,
  CreateAdminClientInput,
  CreateAdminCommercialInput,
} from "../model/adminUser.types";

type Envelope<T> = { success: boolean; data: T };
const url = "/api/admin/users";

export async function getAdminUsers(): Promise<AdminUser[]> {
  const { data } = await apiClient.get<Envelope<AdminUser[]>>(url);
  return data.data;
}

export async function createAdminClient(input: CreateAdminClientInput) {
  const { data } = await apiClient.post<Envelope<AdminUser>>(`${url}/client`, input);
  return data.data;
}

export async function createAdminCommercial(input: CreateAdminCommercialInput) {
  const { data } = await apiClient.post<Envelope<AdminUser>>(`${url}/commercial`, input);
  return data.data;
}

export async function setAdminUserStatus(id: string, isActive: boolean) {
  const { data } = await apiClient.patch<Envelope<AdminUser>>(`${url}/${id}/status`, { isActive });
  return data.data;
}

export function adminUserError(error: unknown, fallback: string): string {
  if (!isAxiosError(error)) return fallback;
  const message = error.response?.data?.message;
  if (Array.isArray(message)) return message[0] ?? fallback;
  return typeof message === "string" ? message : fallback;
}
