import { isAxiosError } from "axios";
import apiClient from "@/shared/api/apiClient";
import type { AdminProject, AdminProjectDetail, AdminProjectOptions, CreateAdminProjectInput } from "../model/adminProject.types";

type Envelope<T> = { success: boolean; data: T };
const url = "/api/admin/projects";

export async function getAdminProjects(): Promise<AdminProject[]> {
  const { data } = await apiClient.get<Envelope<AdminProject[]>>(url);
  return data.data;
}

export async function getAdminProject(id: string): Promise<AdminProjectDetail> {
  const { data } = await apiClient.get<Envelope<AdminProjectDetail>>(`${url}/${id}`);
  return data.data;
}

export async function getAdminProjectOptions(): Promise<AdminProjectOptions> {
  const { data } = await apiClient.get<Envelope<AdminProjectOptions>>(`${url}/options`);
  return data.data;
}

export async function createAdminProject(input: CreateAdminProjectInput): Promise<AdminProjectDetail> {
  const { data } = await apiClient.post<Envelope<AdminProjectDetail>>(url, input);
  return data.data;
}

export function adminProjectError(error: unknown, fallback: string): string {
  if (!isAxiosError(error)) return fallback;
  const message = error.response?.data?.message;
  if (Array.isArray(message)) return message[0] ?? fallback;
  return typeof message === "string" ? message : fallback;
}
