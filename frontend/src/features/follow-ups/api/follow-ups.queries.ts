import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import type {
  SaveFollowUpPolicyInput,
  SendFollowUpInput,
} from "../model/follow-up.types";
import {
  getFollowUpPolicy,
  getFollowUps,
  postponeFollowUp,
  saveFollowUpPolicy,
  sendFollowUp,
  skipFollowUp,
} from "./follow-ups.api";

export function useFollowUpPolicy(projectId?: string) {
  return useQuery({
    queryKey: queryKeys.followUps.policy(projectId ?? ""),
    queryFn: () => getFollowUpPolicy(projectId as string),
    enabled: Boolean(projectId),
  });
}

export function useFollowUps(projectId?: string) {
  return useQuery({
    queryKey: queryKeys.followUps.list(projectId ?? ""),
    queryFn: () => getFollowUps(projectId as string),
    enabled: Boolean(projectId),
    refetchInterval: 60_000,
  });
}

export function useSaveFollowUpPolicy(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveFollowUpPolicyInput) =>
      saveFollowUpPolicy(projectId, input),
    onSuccess: (policy) => {
      client.setQueryData(queryKeys.followUps.policy(projectId), policy);
      void client.invalidateQueries({
        queryKey: queryKeys.followUps.list(projectId),
      });
    },
  });
}

export function useSendFollowUp(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: SendFollowUpInput }) =>
      sendFollowUp(id, input),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({
          queryKey: queryKeys.followUps.list(projectId),
        }),
        client.invalidateQueries({
          queryKey: ["commercial", "lead-interactions"],
        }),
        client.invalidateQueries({ queryKey: ["projects", projectId] }),
      ]);
    },
  });
}

export function usePostponeFollowUp(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, scheduledAt }: { id: string; scheduledAt: string }) =>
      postponeFollowUp(id, scheduledAt),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: queryKeys.followUps.list(projectId) }),
  });
}

export function useSkipFollowUp(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      skipFollowUp(id, reason),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: queryKeys.followUps.list(projectId) }),
  });
}
