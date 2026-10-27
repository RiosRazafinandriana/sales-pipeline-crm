import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import type { AdminProjectStatus, CreateAdminProjectInput, UpdateAdminProjectInput } from "../model/adminProject.types";
import { createAdminProject, getAdminProject, getAdminProjectOptions, getAdminProjects, getProjectArchiveImpact, setAdminProjectStatus, updateAdminProject } from "./adminProject.api";

export function useAdminProjects() {
  return useQuery({ queryKey: queryKeys.adminProjects.list, queryFn: getAdminProjects });
}

export function useAdminProject(id: string | undefined) {
  return useQuery({ queryKey: queryKeys.adminProjects.detail(id ?? ""), queryFn: () => getAdminProject(id!), enabled: Boolean(id) });
}

export function useAdminProjectOptions() {
  return useQuery({ queryKey: queryKeys.adminProjects.options, queryFn: getAdminProjectOptions });
}

export function useProjectArchiveImpact(id: string | undefined, enabled: boolean) {
  return useQuery({ queryKey: queryKeys.adminProjects.archiveImpact(id ?? ""), queryFn: () => getProjectArchiveImpact(id!), enabled: Boolean(id) && enabled });
}

function useInvalidateAdminProjects() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: queryKeys.adminProjects.all });
}

export function useCreateAdminProject() {
  const invalidate = useInvalidateAdminProjects();
  return useMutation({
    mutationFn: (input: CreateAdminProjectInput) => createAdminProject(input),
    onSuccess: invalidate,
  });
}

export function useUpdateAdminProject() {
  const invalidate = useInvalidateAdminProjects();
  return useMutation({ mutationFn: ({ id, input }: { id: string; input: UpdateAdminProjectInput }) => updateAdminProject(id, input), onSuccess: invalidate });
}

export function useSetAdminProjectStatus() {
  const invalidate = useInvalidateAdminProjects();
  return useMutation({ mutationFn: ({ id, status }: { id: string; status: AdminProjectStatus }) => setAdminProjectStatus(id, status), onSuccess: invalidate });
}
