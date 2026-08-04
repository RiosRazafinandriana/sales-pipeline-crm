import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import { createProjectService, deleteProjectService, getProjectServices, updateProjectService } from "./project-services.api";
import type { ProjectServiceInput } from "../model/project-service.types";

export function useProjectServices(projectId: string | undefined) { return useQuery({ queryKey: queryKeys.projectServices.list(projectId ?? ""), queryFn: () => getProjectServices(projectId as string), enabled: Boolean(projectId) }); }
export function useCreateProjectService(projectId: string) { const client = useQueryClient(); return useMutation({ mutationFn: (input: ProjectServiceInput) => createProjectService(projectId, input), onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.projectServices.list(projectId) }) }); }
export function useUpdateProjectService(projectId: string) { const client = useQueryClient(); return useMutation({ mutationFn: ({ id, input }: { id: string; input: Partial<ProjectServiceInput> }) => updateProjectService(projectId, id, input), onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.projectServices.list(projectId) }) }); }
export function useDeleteProjectService(projectId: string) { const client = useQueryClient(); return useMutation({ mutationFn: (id: string) => deleteProjectService(projectId, id), onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.projectServices.list(projectId) }) }); }
