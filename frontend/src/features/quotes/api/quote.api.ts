import axios from "axios";
import apiClient from "@/shared/api/apiClient";
import type {
  CreateQuoteInput,
  QuoteAttachment,
  QuotePaymentSummary,
  RecordQuotePaymentInput,
  PublicQuoteConsultation,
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

export async function listQuoteTemplates(
  projectId: string,
): Promise<QuoteTemplate[]> {
  const { data } = await apiClient.get<ApiEnvelope<QuoteTemplate[]>>(
    `/api/commercial/quote-templates/${projectId}/list/all`,
  );
  return data.data;
}

export async function createQuoteTemplate(
  projectId: string,
  input: SaveQuoteTemplateInput,
): Promise<QuoteTemplate> {
  const { data } = await apiClient.post<ApiEnvelope<QuoteTemplate>>(
    `/api/commercial/quote-templates/${projectId}`,
    input,
  );
  return data.data;
}

export async function updateQuoteTemplate(
  projectId: string,
  templateId: string,
  input: SaveQuoteTemplateInput,
): Promise<QuoteTemplate> {
  const { data } = await apiClient.put<ApiEnvelope<QuoteTemplate>>(
    `/api/commercial/quote-templates/${projectId}/${templateId}`,
    input,
  );
  return data.data;
}

export async function setDefaultQuoteTemplate(
  projectId: string,
  templateId: string,
): Promise<QuoteTemplate> {
  const { data } = await apiClient.patch<ApiEnvelope<QuoteTemplate>>(
    `/api/commercial/quote-templates/${projectId}/${templateId}/default`,
  );
  return data.data;
}

export async function deleteQuoteTemplate(
  projectId: string,
  templateId: string,
): Promise<void> {
  await apiClient.delete(
    `/api/commercial/quote-templates/${projectId}/${templateId}`,
  );
}

export async function uploadQuoteTemplateAsset(
  projectId: string,
  kind: "logo" | "cover",
  file: File,
): Promise<QuoteTemplate> {
  const body = new FormData();
  body.append("file", file);
  const { data } = await apiClient.post<ApiEnvelope<QuoteTemplate>>(
    `/api/commercial/quote-templates/${projectId}/assets/${kind}`,
    body,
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

export async function updateQuoteDraft(
  quoteId: string,
  input: CreateQuoteInput,
): Promise<QuoteAttachment & { leadId: string }> {
  const { data } = await apiClient.put<
    ApiEnvelope<QuoteAttachment & { leadId: string }>
  >(`/api/commercial/quotes/${quoteId}`, input);
  return data.data;
}

export async function getCommercialQuotePublicLink(
  quoteId: string,
): Promise<{ publicUrl: string }> {
  const { data } = await apiClient.get<ApiEnvelope<{ publicUrl: string }>>(
    `/api/commercial/quotes/${quoteId}/public-link`,
  );
  return data.data;
}

export async function getCommercialQuotePreview(
  quoteId: string,
): Promise<PublicQuoteConsultation> {
  const { data } = await apiClient.get<ApiEnvelope<PublicQuoteConsultation>>(
    `/api/commercial/quotes/${quoteId}/preview`,
  );
  return data.data;
}

export async function getPublicQuote(
  token: string,
): Promise<PublicQuoteConsultation> {
  const { data } = await apiClient.get<ApiEnvelope<PublicQuoteConsultation>>(
    `/api/public/quotes/${token}`,
  );
  return data.data;
}

export async function downloadPublicQuoteDocument(
  token: string,
): Promise<void> {
  const { data } = await apiClient.get<Blob>(
    `/api/public/quotes/${token}/document`,
    { responseType: "blob" },
  );
  const url = URL.createObjectURL(data);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "devis.pdf";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export async function rejectPublicQuote(
  token: string,
  reason: string,
): Promise<PublicQuoteConsultation> {
  const { data } = await apiClient.post<ApiEnvelope<PublicQuoteConsultation>>(
    `/api/public/quotes/${token}/reject`,
    { reason },
  );
  return data.data;
}

export async function acceptPublicQuote(
  token: string,
): Promise<PublicQuoteConsultation> {
  const { data } = await apiClient.post<ApiEnvelope<PublicQuoteConsultation>>(
    `/api/public/quotes/${token}/accept`,
  );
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

export async function getQuotePaymentSummary(
  quoteId: string,
): Promise<QuotePaymentSummary> {
  const { data } = await apiClient.get<ApiEnvelope<QuotePaymentSummary>>(
    `/api/commercial/quotes/${quoteId}/payments`,
  );
  return data.data;
}

export async function recordQuotePayment(
  quoteId: string,
  input: RecordQuotePaymentInput,
): Promise<QuotePaymentSummary> {
  const { data } = await apiClient.post<ApiEnvelope<QuotePaymentSummary>>(
    `/api/commercial/quotes/${quoteId}/payments`,
    input,
  );
  return data.data;
}

export function getQuoteApiErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (!axios.isAxiosError(error)) return fallback;
  const apiError = error.response?.data as
    { error?: unknown; message?: unknown } | undefined;
  if (Array.isArray(apiError?.message)) {
    const messages = apiError.message.filter(
      (message): message is string => typeof message === "string",
    );
    if (messages.length > 0) return messages.join(" · ");
  }
  if (typeof apiError?.message === "string") return apiError.message;
  return typeof apiError?.error === "string" ? apiError.error : fallback;
}
