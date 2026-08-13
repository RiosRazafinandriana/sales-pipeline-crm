import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import {
  assignMailAccountUsage,
  assignProjectMailAccountUsage,
  disconnectMailAccount,
  getGoogleAuthorizationUrl,
  getMailAccount,
  getMailAccounts,
  getProjectGoogleAuthorizationUrl,
  getProjectMailAccounts,
  sendMail,
  unassignMailAccountUsage,
  unassignProjectMailAccountUsage,
} from "./mailAccount.api";

export function useMailAccount(projectId?: string) {
  return useQuery({
    queryKey: projectId
      ? queryKeys.mailAccount.effectiveCurrent(projectId)
      : queryKeys.mailAccount.current,
    queryFn: () => getMailAccount(projectId),
    staleTime: 30_000,
  });
}

export function useMailAccounts(projectId?: string) {
  return useQuery({
    queryKey: projectId
      ? queryKeys.mailAccount.effective(projectId)
      : queryKeys.mailAccount.list,
    queryFn: () => getMailAccounts(projectId),
    staleTime: 30_000,
  });
}

export function useProjectMailAccounts(projectId?: string) {
  return useQuery({
    queryKey: queryKeys.mailAccount.project(projectId ?? ""),
    queryFn: () => getProjectMailAccounts(projectId as string),
    enabled: Boolean(projectId),
    staleTime: 30_000,
  });
}

export function useProjectGoogleAuthorization() {
  return useMutation({ mutationFn: getProjectGoogleAuthorizationUrl });
}

export function useAssignProjectMailAccountUsage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: assignProjectMailAccountUsage,
    onSuccess: (configuration) => {
      queryClient.setQueryData(
        queryKeys.mailAccount.project(configuration.projectId),
        configuration,
      );
      void queryClient.invalidateQueries({
        queryKey: queryKeys.mailAccount.effective(configuration.projectId),
      });
    },
  });
}

export function useUnassignProjectMailAccountUsage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: unassignProjectMailAccountUsage,
    onSuccess: (configuration) => {
      queryClient.setQueryData(
        queryKeys.mailAccount.project(configuration.projectId),
        configuration,
      );
      void queryClient.invalidateQueries({
        queryKey: queryKeys.mailAccount.effective(configuration.projectId),
      });
    },
  });
}

export function useGoogleAuthorization() {
  return useMutation({
    mutationFn: getGoogleAuthorizationUrl,
  });
}

export function useDisconnectMailAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: disconnectMailAccount,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.mailAccount.current }),
        queryClient.invalidateQueries({ queryKey: queryKeys.mailAccount.list }),
      ]);
    },
  });
}

export function useAssignMailAccountUsage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: assignMailAccountUsage,
    onSuccess: (configuration) => {
      queryClient.setQueryData(queryKeys.mailAccount.list, configuration);
      void queryClient.invalidateQueries({ queryKey: queryKeys.mailAccount.current });
      void queryClient.invalidateQueries({
        predicate: (query) => query.queryKey.includes("mail-accounts"),
      });
    },
  });
}

export function useUnassignMailAccountUsage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: unassignMailAccountUsage,
    onSuccess: (configuration) => {
      queryClient.setQueryData(queryKeys.mailAccount.list, configuration);
      void queryClient.invalidateQueries({ queryKey: queryKeys.mailAccount.current });
      void queryClient.invalidateQueries({
        predicate: (query) => query.queryKey.includes("mail-accounts"),
      });
    },
  });
}

export function useSendMail() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: sendMail,
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.mailAccount.current,
      }),
  });
}
