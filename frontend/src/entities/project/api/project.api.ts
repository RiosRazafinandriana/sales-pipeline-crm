import apiClient from "@/shared/api/apiClient";
import type { Project } from "../model/project.types";

type ProjectsResponse = {
  success: boolean;
  data: Project[];
};

export async function getMyProjects(): Promise<Project[]> {
  const { data } = await apiClient.get<ProjectsResponse>("/api/projects");
  return data.data;
}
