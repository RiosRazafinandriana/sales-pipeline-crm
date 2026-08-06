import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import {
  getMailTemplate,
  importMailTemplate,
  saveMailTemplate,
} from "./mailTemplate.api";
import type {
  MailTemplateKind,
  SaveMailTemplateInput,
} from "../model/mailTemplate.types";

export function useMailTemplate(
  projectId: string | undefined,
  kind: MailTemplateKind,
) {
  return useQuery({
    queryKey: queryKeys.mailTemplates.detail(projectId ?? "", kind),
    queryFn: () => getMailTemplate(projectId as string, kind),
    enabled: Boolean(projectId),
    staleTime: 30_000,
  });
}

export function useSaveMailTemplate(
  projectId: string,
  kind: MailTemplateKind,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: SaveMailTemplateInput) =>
      saveMailTemplate(projectId, kind, input),
    onSuccess: (template) => {
      queryClient.setQueryData(
        queryKeys.mailTemplates.detail(projectId, kind),
        template,
      );
    },
  });
}

export function useImportMailTemplate(
  projectId: string,
  kind: MailTemplateKind,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (file: File) => importMailTemplate(projectId, kind, file),
    onSuccess: (template) => {
      queryClient.setQueryData(
        queryKeys.mailTemplates.detail(projectId, kind),
        template,
      );
    },
  });
}
