import { isAxiosError } from "axios";
import apiClient from "@/shared/api/apiClient";

type ApiEnvelope<T> = {
  success: boolean;
  data: T;
};

export type MailAccount =
  | {
      connected: false;
      status: "disconnected";
    }
  | {
      connected: false;
      status: "reconnect_required";
      provider: "GMAIL";
      email: string;
      connectedAt: string;
      lastVerifiedAt: string | null;
      verificationError: string | null;
      calendarConnected: boolean;
    }
  | {
      connected: true;
      status: "connected";
      provider: "GMAIL";
      email: string;
      connectedAt: string;
      lastVerifiedAt: string | null;
      verificationError: string | null;
      calendarConnected: boolean;
    };

export type SendMailPayload = {
  to: string;
  subject: string;
  body: string;
  htmlBody?: string;
  qualifiedLeadId?: string;
  attachments?: File[];
};

export type SendMailResult = {
  messageId: string;
  accepted: string[];
  rejected: string[];
  interactionRecorded: boolean;
};

export async function getMailAccount(): Promise<MailAccount> {
  const { data } = await apiClient.get<ApiEnvelope<MailAccount>>(
    "/api/commercial/mail/account",
  );

  return data.data;
}

export async function getGoogleAuthorizationUrl(): Promise<string> {
  const { data } = await apiClient.get<
    ApiEnvelope<{ authorizationUrl: string }>
  >("/api/commercial/mail/accounts/google/authorize");

  return data.data.authorizationUrl;
}

export async function disconnectMailAccount(): Promise<void> {
  await apiClient.delete("/api/commercial/mail/account");
}

export async function sendMail(
  payload: SendMailPayload,
): Promise<SendMailResult> {
  const formData = new FormData();
  formData.append("to", payload.to);
  formData.append("subject", payload.subject);
  formData.append("body", payload.body);
  if (payload.htmlBody) {
    formData.append("htmlBody", payload.htmlBody);
  }

  if (payload.qualifiedLeadId) {
    formData.append("qualifiedLeadId", payload.qualifiedLeadId);
  }

  payload.attachments?.forEach((file) => {
    formData.append("attachments", file, file.name);
  });

  const { data } = await apiClient.postForm<ApiEnvelope<SendMailResult>>(
    "/api/commercial/mail/send",
    formData,
  );

  return data.data;
}

export function getMailApiErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (isAxiosError<{ error?: string; message?: string }>(error)) {
    return (
      error.response?.data?.error ??
      error.response?.data?.message ??
      error.message ??
      fallback
    );
  }

  return error instanceof Error ? error.message : fallback;
}
