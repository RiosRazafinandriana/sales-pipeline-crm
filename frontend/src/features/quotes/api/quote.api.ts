import axios from "axios";
import apiClient from "@/shared/api/apiClient";
import type {
  CreateQuoteInput,
  QuoteAttachment,
  QuoteTemplate,
  SaveQuoteTemplateInput,
} from "../model/quote.types";

type ApiEnvelope<T> = {
  success: boolean;
  data: T;
};

export async function getQuoteTemplate(
  projectId: string,
): Promise<QuoteTemplate | null> {
  const { data } = await apiClient.get<ApiEnvelope<QuoteTemplate | null>>(
    `/api/commercial/quote-templates/${projectId}`,
  );
  return data.data;
}

export async function saveQuoteTemplate(
  projectId: string,
  input: SaveQuoteTemplateInput,
): Promise<QuoteTemplate> {
  const { data } = await apiClient.put<ApiEnvelope<QuoteTemplate>>(
    `/api/commercial/quote-templates/${projectId}`,
    input,
  );
  return data.data;
}

export async function createQuoteForLead(
  leadId: string,
  input: CreateQuoteInput,
): Promise<QuoteAttachment & { leadId: string }> {
  const { data } = await apiClient.post<
    ApiEnvelope<QuoteAttachment & { leadId: string }>
  >(`/api/commercial/quotes/leads/${leadId}`, input);
  return data.data;
}

export async function downloadQuoteDocument(
  quote: Pick<QuoteAttachment, "id" | "fileName">,
): Promise<void> {
  const { data } = await apiClient.get<Blob>(
    `/api/commercial/quotes/${quote.id}/document`,
    { responseType: "blob" },
  );
  const url = URL.createObjectURL(data);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = quote.fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export async function getQuoteDocumentFile(
  quote: Pick<QuoteAttachment, "id" | "fileName">,
): Promise<File> {
  const { data } = await apiClient.get<Blob>(
    `/api/commercial/quotes/${quote.id}/document`,
    { responseType: "blob" },
  );

  return new File([data], quote.fileName, {
    type: data.type || "application/pdf",
  });
}

export function getQuoteApiErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (!axios.isAxiosError(error)) return fallback;
  const apiError = error.response?.data as { error?: unknown } | undefined;
  return typeof apiError?.error === "string" ? apiError.error : fallback;
}
