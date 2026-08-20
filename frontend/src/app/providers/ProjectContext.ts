import { createContext } from "react";
import type { Project } from "@/entities/project/model/project.types";

export type ProjectContextValue = {
  projects: Project[];
  currentProject: Project | null;
  loading: boolean;
  error: string | null;
  selectProject: (projectId: string) => void;
  updateProject: (project: Project) => void;
};

export const ProjectContext = createContext<ProjectContextValue | null>(null);
