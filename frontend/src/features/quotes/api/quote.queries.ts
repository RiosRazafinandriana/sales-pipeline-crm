import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import {
  createQuoteForLead,
  getQuoteTemplate,
  saveQuoteTemplate,
} from "./quote.api";
import type {
  CreateQuoteInput,
  SaveQuoteTemplateInput,
} from "../model/quote.types";

export function useQuoteTemplate(projectId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.quotes.template(projectId ?? ""),
    queryFn: () => getQuoteTemplate(projectId as string),
    enabled: Boolean(projectId),
    staleTime: 30_000,
  });
}

export function useSaveQuoteTemplate(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: SaveQuoteTemplateInput) =>
      saveQuoteTemplate(projectId, input),
    onSuccess: (template) => {
      queryClient.setQueryData(queryKeys.quotes.template(projectId), template);
      queryClient.invalidateQueries({
        queryKey: queryKeys.quotes.all(projectId),
      });
    },
  });
}

export function useCreateQuote(projectId: string, leadId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateQuoteInput) =>
      createQuoteForLead(leadId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["projects", projectId],
      });
    },
  });
}
