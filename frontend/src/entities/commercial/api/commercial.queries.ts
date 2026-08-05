import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import type {
  CreateCommercialInput,
  UpdateCommercialInput,
} from "../model/commercial.types";
import {
  createCommercial,
  deleteCommercial,
  getCommercials,
  resetCommercialPassword,
  setCommercialStatus,
  updateCommercial,
} from "./commercial.api";

// Périmètre compte et non projet : la liste couvre tous les projets du client,
// elle n'est donc pas conditionnée à une sélection de projet.
export function useCommercials() {
  return useQuery({
    queryKey: queryKeys.commercials.list,
    queryFn: getCommercials,
  });
}

function useInvalidateCommercials() {
  const client = useQueryClient();

  return () =>
    client.invalidateQueries({ queryKey: queryKeys.commercials.all });
}

export function useCreateCommercial() {
  const invalidate = useInvalidateCommercials();

  return useMutation({
    mutationFn: (input: CreateCommercialInput) => createCommercial(input),
    onSuccess: invalidate,
  });
}

export function useUpdateCommercial() {
  const invalidate = useInvalidateCommercials();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateCommercialInput }) =>
      updateCommercial(id, input),
    onSuccess: invalidate,
  });
}

export function useResetCommercialPassword() {
  return useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) =>
      resetCommercialPassword(id, password),
  });
}

export function useSetCommercialStatus() {
  const invalidate = useInvalidateCommercials();

  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      setCommercialStatus(id, isActive),
    onSuccess: invalidate,
  });
}

export function useDeleteCommercial() {
  const invalidate = useInvalidateCommercials();

  return useMutation({
    mutationFn: (id: string) => deleteCommercial(id),
    onSuccess: invalidate,
  });
}
