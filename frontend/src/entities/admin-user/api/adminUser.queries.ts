import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import type { CreateAdminClientInput, CreateAdminCommercialInput, UpdateAdminUserInput } from "../model/adminUser.types";
import { createAdminClient, createAdminCommercial, getAdminUser, getAdminUsers, resetAdminUserPassword, setAdminUserProjects, setAdminUserStatus, updateAdminUser } from "./adminUser.api";

export function useAdminUsers() {
  return useQuery({ queryKey: queryKeys.adminUsers.list, queryFn: getAdminUsers });
}

export function useAdminUser(id: string | null) {
  return useQuery({ queryKey: queryKeys.adminUsers.detail(id ?? ""), queryFn: () => getAdminUser(id!), enabled: Boolean(id) });
}

function useInvalidateAdminUsers() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: queryKeys.adminUsers.all });
}

export function useCreateAdminClient() {
  const invalidate = useInvalidateAdminUsers();
  return useMutation({ mutationFn: (input: CreateAdminClientInput) => createAdminClient(input), onSuccess: invalidate });
}

export function useCreateAdminCommercial() {
  const invalidate = useInvalidateAdminUsers();
  return useMutation({ mutationFn: (input: CreateAdminCommercialInput) => createAdminCommercial(input), onSuccess: invalidate });
}

export function useSetAdminUserStatus() {
  const invalidate = useInvalidateAdminUsers();
  return useMutation({ mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => setAdminUserStatus(id, isActive), onSuccess: invalidate });
}

export function useUpdateAdminUser() {
  const invalidate = useInvalidateAdminUsers();
  return useMutation({ mutationFn: ({ id, input }: { id: string; input: UpdateAdminUserInput }) => updateAdminUser(id, input), onSuccess: invalidate });
}

export function useSetAdminUserProjects() {
  const invalidate = useInvalidateAdminUsers();
  return useMutation({ mutationFn: ({ id, projectIds }: { id: string; projectIds: string[] }) => setAdminUserProjects(id, projectIds), onSuccess: invalidate });
}

export function useResetAdminUserPassword() {
  return useMutation({ mutationFn: ({ id, password }: { id: string; password: string }) => resetAdminUserPassword(id, password) });
}
