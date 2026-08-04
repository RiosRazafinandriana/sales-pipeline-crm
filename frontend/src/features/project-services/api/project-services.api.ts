import apiClient from "@/shared/api/apiClient";
import type { ProjectService, ProjectServiceInput } from "../model/project-service.types";

type Envelope<T> = { success: boolean; data: T };
const url = (projectId: string) => `/api/commercial/projects/${projectId}/services`;

export async function getProjectServices(projectId: string) { const { data } = await apiClient.get<Envelope<ProjectService[]>>(url(projectId)); return data.data; }
export async function createProjectService(projectId: string, input: ProjectServiceInput) { const { data } = await apiClient.post<Envelope<ProjectService>>(url(projectId), input); return data.data; }
export async function updateProjectService(projectId: string, id: string, input: Partial<ProjectServiceInput>) { const { data } = await apiClient.patch<Envelope<ProjectService>>(`${url(projectId)}/${id}`, input); return data.data; }
export async function deleteProjectService(projectId: string, id: string) { await apiClient.delete(`${url(projectId)}/${id}`); }
