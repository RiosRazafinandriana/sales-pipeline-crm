import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import type { CreateAdminProjectInput } from "../model/adminProject.types";
import { createAdminProject, getAdminProject, getAdminProjectOptions, getAdminProjects } from "./adminProject.api";

export function useAdminProjects() {
  return useQuery({ queryKey: queryKeys.adminProjects.list, queryFn: getAdminProjects });
}

export function useAdminProject(id: string | undefined) {
  return useQuery({ queryKey: queryKeys.adminProjects.detail(id ?? ""), queryFn: () => getAdminProject(id!), enabled: Boolean(id) });
}

export function useAdminProjectOptions() {
  return useQuery({ queryKey: queryKeys.adminProjects.options, queryFn: getAdminProjectOptions });
}

export function useCreateAdminProject() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateAdminProjectInput) => createAdminProject(input),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.adminProjects.all }),
  });
}
