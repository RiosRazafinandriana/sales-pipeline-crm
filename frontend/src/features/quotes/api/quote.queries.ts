import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import {
  createQuoteForLead,
  getCommercialQuotePreview,
  getQuoteTemplate,
  saveQuoteTemplate,
  listQuoteTemplates,
  createQuoteTemplate,
  updateQuoteTemplate,
  setDefaultQuoteTemplate,
  deleteQuoteTemplate,
  updateQuoteDraft,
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

export function useQuoteTemplates(projectId: string | undefined) {
  return useQuery({
    queryKey: [...queryKeys.quotes.template(projectId ?? ""), "list"],
    queryFn: () => listQuoteTemplates(projectId as string),
    enabled: Boolean(projectId),
  });
}

export function useQuoteTemplateLibrary(projectId: string) {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: queryKeys.quotes.template(projectId) });
  return {
    create: useMutation({ mutationFn: (input: SaveQuoteTemplateInput) => createQuoteTemplate(projectId, input), onSuccess: invalidate }),
    update: useMutation({ mutationFn: ({ templateId, input }: { templateId: string; input: SaveQuoteTemplateInput }) => updateQuoteTemplate(projectId, templateId, input), onSuccess: invalidate }),
    setDefault: useMutation({ mutationFn: (templateId: string) => setDefaultQuoteTemplate(projectId, templateId), onSuccess: invalidate }),
    remove: useMutation({ mutationFn: (templateId: string) => deleteQuoteTemplate(projectId, templateId), onSuccess: invalidate }),
  };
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

export function useCommercialQuote(projectId: string | undefined, quoteId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.quotes.detail(projectId ?? "", quoteId ?? ""),
    queryFn: () => getCommercialQuotePreview(quoteId as string),
    enabled: Boolean(projectId && quoteId),
  });
}

export function useUpdateQuote(projectId: string, quoteId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateQuoteInput) => updateQuoteDraft(quoteId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.quotes.detail(projectId, quoteId),
      });
      void queryClient.invalidateQueries({
        queryKey: ["projects", projectId],
      });
    },
  });
}
