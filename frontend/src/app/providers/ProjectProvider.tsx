import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { isAxiosError } from "axios";
import { getMyProjects } from "@/entities/project/api/project.api";
import {
  clearStoredProjectId,
  getStoredProjectId,
  storeProjectId,
} from "@/entities/project/lib/projectSelectionStorage";
import type { Project } from "@/entities/project/model/project.types";
import { useAuth } from "@/features/auth/session/useAuth";
import { isProjectScopedRole } from "@/shared/constants/navigation";
import { ProjectContext, type ProjectContextValue } from "./ProjectContext";

type ProjectProviderProps = {
  children: ReactNode;
};

type ProjectState = {
  ownerId: string | null;
  projects: Project[];
  selectedProjectId: string | null;
  loading: boolean;
  error: string | null;
};

const initialState: ProjectState = {
  ownerId: null,
  projects: [],
  selectedProjectId: null,
  loading: false,
  error: null,
};

function getErrorMessage(error: unknown): string {
  if (isAxiosError<{ error?: string; message?: string }>(error)) {
    return (
      error.response?.data?.error ??
      error.response?.data?.message ??
      error.message
    );
  }

  return error instanceof Error
    ? error.message
    : "Impossible de charger les projets";
}

export function ProjectProvider({ children }: ProjectProviderProps) {
  const { user } = useAuth();
  const previousUserId = useRef<string | null>(null);
  const [state, setState] = useState<ProjectState>(initialState);

  useEffect(() => {
    let cancelled = false;

    const hasProjectAccess = isProjectScopedRole(user?.role);

    if (!user || !hasProjectAccess) {
      if (!user && previousUserId.current) {
        clearStoredProjectId(previousUserId.current);
      }

      previousUserId.current = user?.id ?? null;
      queueMicrotask(() => {
        if (!cancelled) setState(initialState);
      });
      return () => {
        cancelled = true;
      };
    }

    previousUserId.current = user.id;
    const loadProjects = async (): Promise<void> => {
      setState({
        ownerId: user.id,
        projects: [],
        selectedProjectId: null,
        loading: true,
        error: null,
      });

      try {
        const projects = await getMyProjects();
        if (cancelled) return;

        const storedProjectId = getStoredProjectId(user.id);
        const storedProjectExists = projects.some(
          (project) => project.id === storedProjectId,
        );
        if (!storedProjectExists && storedProjectId) {
          clearStoredProjectId(user.id);
        }

        const selectedProjectId = storedProjectExists
          ? storedProjectId
          : projects.length === 1
            ? projects[0].id
            : null;

        if (selectedProjectId) {
          storeProjectId(user.id, selectedProjectId);
        }

        setState({
          ownerId: user.id,
          projects,
          selectedProjectId,
          loading: false,
          error: null,
        });
      } catch (projectError) {
        if (cancelled) return;
        setState({
          ownerId: user.id,
          projects: [],
          selectedProjectId: null,
          loading: false,
          error: getErrorMessage(projectError),
        });
      }
    };

    void loadProjects();

    return () => {
      cancelled = true;
    };
  }, [user]);

  const value = useMemo<ProjectContextValue>(() => {
    const belongsToCurrentUser = state.ownerId === user?.id;
    const projects = belongsToCurrentUser ? state.projects : [];
    const currentProject =
      projects.find((project) => project.id === state.selectedProjectId) ?? null;
    const hasProjectAccess = isProjectScopedRole(user?.role);

    return {
      projects,
      currentProject,
      loading:
        hasProjectAccess && (!belongsToCurrentUser || state.loading),
      error: belongsToCurrentUser ? state.error : null,
      selectProject: (projectId: string) => {
        if (!user || !projects.some((project) => project.id === projectId)) {
          return;
        }

        storeProjectId(user.id, projectId);
        setState((currentState) => ({
          ...currentState,
          selectedProjectId: projectId,
        }));
      },
      updateProject: (project: Project) => {
        setState((currentState) => ({
          ...currentState,
          projects: currentState.projects.map((candidate) =>
            candidate.id === project.id ? project : candidate,
          ),
        }));
      },
    };
  }, [state, user]);

  return (
    <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>
  );
}
