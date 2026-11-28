import { isAxiosError } from "axios";
import apiClient from "@/shared/api/apiClient";
import type { AdminProject, AdminProjectCommercials, AdminProjectDetail, AdminProjectOptions, AdminProjectStatus, CreateAdminProjectInput, ProjectArchiveImpact, UpdateAdminProjectInput } from "../model/adminProject.types";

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

export async function getAdminProjectCommercials(id: string): Promise<AdminProjectCommercials> {
  const { data } = await apiClient.get<Envelope<AdminProjectCommercials>>(`${url}/${id}/commercials`);
  return data.data;
}

export async function setAdminProjectCommercials(id: string, commercialIds: string[]): Promise<AdminProjectCommercials> {
  const { data } = await apiClient.patch<Envelope<AdminProjectCommercials>>(`${url}/${id}/commercials`, { commercialIds });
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

export async function updateAdminProject(id: string, input: UpdateAdminProjectInput): Promise<AdminProjectDetail> {
  const { data } = await apiClient.patch<Envelope<AdminProjectDetail>>(`${url}/${id}`, input);
  return data.data;
}

export async function getProjectArchiveImpact(id: string): Promise<ProjectArchiveImpact> {
  const { data } = await apiClient.get<Envelope<ProjectArchiveImpact>>(`${url}/${id}/archive-impact`);
  return data.data;
}

export async function setAdminProjectStatus(id: string, status: AdminProjectStatus): Promise<AdminProjectDetail> {
  const { data } = await apiClient.patch<Envelope<AdminProjectDetail>>(`${url}/${id}/status`, { status });
  return data.data;
}

export function adminProjectError(error: unknown, fallback: string): string {
  if (!isAxiosError(error)) return fallback;
  const message = error.response?.data?.message;
  if (Array.isArray(message)) return message[0] ?? fallback;
  return typeof message === "string" ? message : fallback;
}
