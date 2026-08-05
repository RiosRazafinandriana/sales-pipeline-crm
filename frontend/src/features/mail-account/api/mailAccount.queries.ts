import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import {
  disconnectMailAccount,
  getGoogleAuthorizationUrl,
  getMailAccount,
  sendMail,
} from "./mailAccount.api";

export function useMailAccount() {
  return useQuery({
    queryKey: queryKeys.mailAccount.current,
    queryFn: getMailAccount,
    staleTime: 30_000,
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
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.mailAccount.current,
      }),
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
