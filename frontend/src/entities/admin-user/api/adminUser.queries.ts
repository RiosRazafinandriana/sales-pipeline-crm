import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import type { CreateAdminClientInput, CreateAdminCommercialInput } from "../model/adminUser.types";
import { createAdminClient, createAdminCommercial, getAdminUsers, setAdminUserStatus } from "./adminUser.api";

export function useAdminUsers() {
  return useQuery({ queryKey: queryKeys.adminUsers.list, queryFn: getAdminUsers });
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
